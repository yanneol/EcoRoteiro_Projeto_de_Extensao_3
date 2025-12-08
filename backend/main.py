from fastapi import FastAPI, HTTPException, Security, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from typing import List, Optional
import os
import json
import logging
import chromadb
from dotenv import load_dotenv
from supabase_client import supabase
from groq import Groq

load_dotenv()

app = FastAPI(title="EcoRoteiro (Final)", version="1.4.0")
bearer_scheme = HTTPBearer()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_key = os.environ.get("GROQ_API_KEY")
groq_client = Groq(api_key=api_key) if api_key else None

try:
    client = chromadb.PersistentClient(path="./chroma_db_store")
    collection = client.get_or_create_collection(name="ecoroteiro_locais")
except Exception:
    collection = None

# -----------------------------
# FUNÇÕES AUXILIARES
# -----------------------------
def limitar_tres_frases(texto: str) -> str:
    import re
    if not texto:
        return ""
    frases = re.split(r'(?<=[.!?])\s+', texto.strip())
    frases = [f.strip() for f in frases if f.strip()]
    return " ".join(frases[:3])

def normalize_interesses(raw):
    if not raw:
        return []
    if isinstance(raw, list):
        return raw
    if isinstance(raw, str):
        return [raw]
    return []

def get_difficulty_restriction(user_level: str) -> str:
    level = (user_level or "").lower()
    if level == "iniciante":
        return "A dificuldade máxima permitida é: fácil."
    if level == "intermediario":
        return "A dificuldade máxima permitida é: médio."
    if level == "avancado":
        return "Sem restrições."
    return "A dificuldade máxima permitida é: fácil."

# -----------------------------
# MODELS
# -----------------------------
class UserLogin(BaseModel):
    email: str
    password: str

class UserSignup(BaseModel):
    email: str
    password: str
    name: str

class ChatMessage(BaseModel):
    message: str
    user_id: Optional[str] = None
    history: List[dict] = []

class UserProfile(BaseModel):
    nome: Optional[str] = None
    condicao_fisica: Optional[str] = None
    nivel_experiencia: Optional[str] = None
    interesses_usuario: List[str] = []

# -----------------------------
# AUTENTICAÇÃO
# -----------------------------
@app.post("/signup")
async def signup(user: UserSignup):
    try:
        res = supabase.auth.sign_up({
            "email": user.email,
            "password": user.password,
            "options": {"data": {"full_name": user.name}}
        })
        user_id = getattr(res.user, "id", None) if hasattr(res, "user") else res.get("user", {}).get("id")
        if user_id:
            supabase.table("perfis").upsert({"id": user_id, "nome": user.name}).execute()
        return {"message": "Sucesso"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/login")
async def login(user: UserLogin):
    try:
        res = supabase.auth.sign_in_with_password({
            "email": user.email,
            "password": user.password
        })
        session = getattr(res, "session", None) or res.get("session")
        return {"session": session}
    except:
        raise HTTPException(status_code=401, detail="Erro no login")

def get_user_id_from_token(token):
    try:
        user_auth = supabase.auth.get_user(token.credentials)
        user = getattr(user_auth, "user", None) or getattr(user_auth, "data", {}).get("user") or {}
        if isinstance(user, dict):
            return user.get("id")
        return getattr(user, "id", None)
    except:
        return None

# -----------------------------
# PERFIL
# -----------------------------
@app.get("/profile")
async def get_profile(token: HTTPAuthorizationCredentials = Security(bearer_scheme)):
    try:
        user_id = get_user_id_from_token(token)
        if not user_id:
            return {}
        resp = supabase.table("perfis").select("*").eq("id", user_id).execute()
        data = getattr(resp, "data", None) or resp.get("data", [])
        return data[0] if data else {}
    except:
        return {}

@app.put("/profile")
async def update_profile(profile: UserProfile, token: HTTPAuthorizationCredentials = Security(bearer_scheme)):
    try:
        user_id = get_user_id_from_token(token)
        if not user_id:
            raise HTTPException(status_code=401, detail="Usuário não autenticado")
        dados = profile.model_dump()
        dados["id"] = user_id
        supabase.table("perfis").upsert(dados).execute()
        return {"message": "Salvo"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))



# Assumindo que todas as funções auxiliares e variáveis globais (app, groq_client, supabase, collection) estão definidas.

@app.post("/chat")
async def chat(message: ChatMessage, token: HTTPAuthorizationCredentials = Security(bearer_scheme)):

    if not groq_client:
        return {"response": "API Key não configurada", "perfil_completo": False}

    # 1. BUSCAR E ANALISAR O PERFIL DO USUÁRIO
    user_id = get_user_id_from_token(token)
    perfil = {}
    if user_id:
        try:
            resp = supabase.table("perfis").select("*").eq("id", user_id).execute()
            perfil = resp.data[0] if hasattr(resp, "data") and resp.data else {}
        except Exception as e:
            logging.error(f"Aviso: Não foi possível carregar o perfil do usuário para o chat: {e}")
            
    # 2. PREPARAR INFORMAÇÕES E LISTA DE CAMPOS FALTANDO
    nivel = (perfil.get("nivel_experiencia") or "").lower()
    condicao = perfil.get("condicao_fisica")
    interesses_list = normalize_interesses(perfil.get("interesses_usuario"))
    interesses = ', '.join(interesses_list) or 'Não informados'
    
    perfil_info = f"""
    Informações Atuais do Perfil do Usuário:
    - Nível de Experiência: {nivel or 'Não informado'}
    - Condição Física: {condicao or 'Não informado'}
    - Interesses Principais: {interesses}
    """
    
    # Identifica o que o usuário AINDA precisa informar
    campos_faltando = []
    if not nivel: campos_faltando.append("Nível de Experiência")
    if not condicao: campos_faltando.append("Condição Física")
    if not interesses_list: campos_faltando.append("Interesses")

    campos_para_perguntar = ", ".join(campos_faltando) or "Nenhum"
    perfil_completo = len(campos_faltando) == 0

    # 3. BUSCA CONTEXTO LOCAL (RAG) - Lógica de enriquecimento da busca
    locais_filtrados = []
    search_query = message.message
    is_greeting = len(message.message.strip()) <= 3 or message.message.lower().strip() in ["oi", "olá", "e aí", "bom dia", "boa tarde"]

    if is_greeting and perfil_completo:
        # Busca enriquecida com o perfil
        search_query = f"Sugestões de ecoturismo nível {nivel} com foco em {interesses} no Ceará."
    elif is_greeting and not perfil_completo:
        # Busca segura (apenas para ter algum contexto caso o usuário ignore as perguntas)
        search_query = "Trilhas fáceis para iniciantes no Ceará"

    if collection:
        try:
            results = collection.query(query_texts=[search_query], n_results=10)
            docs = results.get("documents") if isinstance(results, dict) else None
            if docs and docs[0]:
                for d in docs[0]:
                    try:
                        loc = json.loads(d)
                        locais_filtrados.append(loc)
                    except:
                        pass
        except Exception as e:
            logging.error(f"Erro no RAG: {e}")
            pass
            
    # 4. Filtrar locais pela dificuldade PERMITIDA
    if perfil_completo:
        locais_filtrados = [
            loc for loc in locais_filtrados
            if dificuldade_ok(nivel, loc.get("dificuldade", ""))
        ]

    contexto = json.dumps({"locais_permitidos": locais_filtrados}, ensure_ascii=False)

    # 5. DEFINE O PROMPT DE SISTEMA (Lógica final)
    if perfil_completo:
        system_prompt = f"""
Você é um guia de ecoturismo especializado EXCLUSIVAMENTE no estado do Ceará.

{perfil_info}
REGRAS OBRIGATÓRIAS:
1. Responda com NO MÁXIMO 3 frases.
2. Sugira apenas 1 ou 2 opções, usando o contexto de "locais_permitidos".
3. **SE "locais_permitidos" estiver vazio:** NUNCA use a frase 'Não encontrei trilhas compatíveis'. Em vez disso, use seu conhecimento para sugerir genericamente um tipo de ambiente compatível com o perfil (Ex: 'parques urbanos' ou 'trilhas curtas em serra') e pergunte sobre ele.
4. **CONCLUSÃO:** Sempre finalize a resposta com uma pergunta que avance o tópico atual.
5. Nunca cite outro estado fora do Ceará.

locais_permitidos: {contexto}
"""
    else: # Perfil Incompleto - PRIORIZAÇÃO MÁXIMA
        campos_faltantes_str = campos_para_perguntar
        system_prompt = f"""
O usuário ainda não completou o perfil.
Sua única tarefa é perguntar EXCLUSIVAMENTE sobre os campos que faltam.
Os campos que faltam são: {campos_faltantes_str}.
Use no máximo 2 frases.
Finalize com uma pergunta direta sobre um desses campos.
"""

    # 6. CONSTRÓI A LISTA COMPLETA DE MENSAGENS E CHAMA A IA
    messages = [{"role": "system", "content": system_prompt}] 
    
    # Inclui o histórico de mensagens
    for msg in message.history:
        messages.append({"role": msg.get("role", "assistant"), "content": msg.get("text", "")})
        
    messages.append({"role": "user", "content": message.message})

    try:
        completion = groq_client.chat.completions.create(
            messages=messages,
            model="llama-3.3-70b-versatile"
        )

        resposta_bruta = completion.choices[0].message.content
        final = limitar_tres_frases(resposta_bruta) # Trunca para 3 frases (Garante a concisão)
        
        # A lógica de MANDATORY_CLOSING foi removida

        return {
            "response": final,
            "perfil_completo": perfil_completo,
            "locais_usados": locais_filtrados
        }

    except Exception as e:
        logging.error(f"Erro ao processar resposta: {e}")
        raise HTTPException(status_code=500, detail="Erro ao processar resposta")

# -----------------------------
# ROTEIROS
# -----------------------------
@app.post("/routes/suggest")
async def suggest(request: Request, token: HTTPAuthorizationCredentials = Security(bearer_scheme)):
    if not groq_client:
        return []

    user_id = get_user_id_from_token(token)
    perfil = {}
    if user_id:
        resp = supabase.table("perfis").select("*").eq("id", user_id).execute()
        perfil = getattr(resp, "data", None) or resp.get("data", [])
        perfil = perfil[0] if perfil else {}

    nivel = (perfil.get('nivel_experiencia') or 'iniciante').lower()
    interesses = normalize_interesses(perfil.get('interesses_usuario'))

    restricao = get_difficulty_restriction(nivel)

    prompt = (
        f"Gere 3 roteiros de ecoturismo em Fortaleza apenas com locais permitidos "
        f"para o nível {nivel} e interesses {interesses}. {restricao} "
        'Responda SOMENTE com JSON no formato: '
        '{"routes":[{"title":"","description":"","difficulty":"","highlights":[]}]}'
    )

    try:
        completion = groq_client.chat.completions.create(
            messages=[{"role": "user", "content": prompt}],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"}
        )
        raw = completion.choices[0].message.content
        parsed = json.loads(raw)
        return parsed.get("routes", [])
    except:
        return []

# -----------------------------
# MAIN
# -----------------------------
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))
