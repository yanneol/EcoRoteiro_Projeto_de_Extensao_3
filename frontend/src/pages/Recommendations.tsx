import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom'; // Importa useNavigate

interface RouteSuggestion {
  title: string;
  description: string;
  difficulty: string;
  highlights: string[];
}

const getDifficultyColor = (difficulty: string) => {
  switch (difficulty.toLowerCase()) {
    case 'fácil':
      return 'bg-green-500 text-white';
    case 'médio':
      return 'bg-yellow-500 text-gray-800';
    case 'difícil':
      return 'bg-red-500 text-white';
    default:
      return 'bg-gray-400 text-gray-800';
  }
};

const Recommendations: React.FC = () => {
  const navigate = useNavigate(); // Inicializa o hook
  const [recommendations, setRecommendations] = useState<RouteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userName, setUserName] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    const savedName = localStorage.getItem('userName') || 'Viajante';
    setUserName(savedName);

    if (!token) {
      toast.error('Você precisa estar logado para ver recomendações.');
      setIsLoading(false);
      return;
    }

    const fetchRecommendations = async () => {
      setIsLoading(true);
      setRecommendations([]);

      try {
        const response = await fetch('http://localhost:8000/routes/suggest', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.ok) {
          const data = await response.json();

          if (data && Array.isArray(data)) {
            setRecommendations(data);
          } else {
            setRecommendations([]);
          }
        } else {
          throw new Error(
            'Falha ao gerar roteiros. Verifique a chave Groq no backend.'
          );
        }
      } catch (error: any) {
        console.error('Erro ao carregar sugestões:', error);
        toast.error(
          `Erro: ${
            error.message ||
            'Verifique se o backend está rodando e se a chave Groq está configurada.'
          }`
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchRecommendations();
  }, []);

  return (
    <div className="min-h-screen pt-24 px-4 max-w-7xl mx-auto pb-12 transition-colors">
      {/* BOTÃO VOLTAR */}
      <button
        onClick={() => navigate(-1)}
        className="text-nature-emerald hover:text-nature-jade font-medium flex items-center mb-6 transition-colors"
      >
        <span className="mr-2">←</span> Voltar
      </button>

      <h1 className="text-4xl font-extrabold text-nature-emerald mb-2">
        Suas Recomendações
      </h1>
      <p className="text-xl text-gray-600 dark:text-gray-400 mb-8">
        Roteiros únicos, criados para você, {userName}.
      </p>

      {isLoading && (
        <div className="text-center mt-12">
          <p className="text-lg text-nature-emerald">
            A IA está gerando seus roteiros personalizados...
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Isso pode levar alguns segundos, dependendo da resposta do serviço
            Groq.
          </p>
        </div>
      )}

      {!isLoading && recommendations.length === 0 && (
        <div className="text-center mt-12 p-8 bg-yellow-50 dark:bg-yellow-900/50 border border-yellow-300 dark:border-yellow-700 rounded-xl">
          <h2 className="text-2xl font-bold text-yellow-800 dark:text-yellow-300 mb-2">
            Nenhum Roteiro Encontrado
          </h2>
          <p className="text-gray-700 dark:text-gray-400">
            Pode ser um erro na geração da IA ou a chave Groq (backend) está
            ausente. Tente atualizar seu perfil ou verifique o console.
          </p>
        </div>
      )}

      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3 mt-8">
        {recommendations.map((route, index) => (
          <div
            key={index}
            className="group bg-white dark:bg-gray-800 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-2xl transition-all duration-300 hover:-translate-y-1"
          >
            <div className="h-48 overflow-hidden relative">
              <img
                src="https://images.unsplash.com/photo-1549479361-b4fa01b81609?auto=format&fit=crop&w=800&q=80"
                alt={route.title}
                className="w-full h-full object-cover"
              />
              {/* Tag de Dificuldade */}
              <div
                className={`absolute top-4 right-4 px-3 py-1 rounded-full text-xs font-bold ${getDifficultyColor(
                  route.difficulty
                )} shadow-sm`}
              >
                {route.difficulty}
              </div>
            </div>

            <div className="p-6">
              <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-2 line-clamp-1">
                {route.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm mb-4 line-clamp-3 leading-relaxed">
                {route.description}
              </p>

              {/* Destaques (Highlights) */}
              <div className="flex flex-wrap gap-2 mb-4">
                {route.highlights?.map((tag, idx) => (
                  <span
                    key={idx}
                    className="bg-nature-mint/40 dark:bg-nature-emerald/20 text-nature-emerald dark:text-nature-light-green text-xs font-medium px-3 py-1 rounded-full"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Recommendations;
