import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';

interface LoginProps {
  onLogin?: (email: string, password: string) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const handleLogin = async (email: string, password: string) => {
    try {
      const response = await fetch('http://localhost:8000/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        toast.error('Login falhou. Verifique seus dados.');
        return false;
      }

      const accessToken = data?.session?.access_token;
      
      if (accessToken) {
        localStorage.setItem('accessToken', accessToken);

        // Busca o perfil para pegar o nome
        try {
            const profileRes = await fetch('http://localhost:8000/profile', {
                headers: { 'Authorization': `Bearer ${accessToken}` }
            });
            const profileData = await profileRes.json();
            
            if (profileData && profileData.nome) {
                localStorage.setItem('userName', profileData.nome);
            } else {
                localStorage.setItem('userName', 'Viajante');
            }
        } catch (e) {
            localStorage.setItem('userName', 'Viajante');
        }

        // Avisa o App.tsx que o usuário mudou!
        window.dispatchEvent(new Event('userUpdated'));

        toast.success('Login realizado!');
        
        // 👇 MUDANÇA AQUI: Navega para o DASHBOARD (Menu) em vez do Chatbot
        navigate('/dashboard'); 
        
        return true;
      }
      return false;
    } catch (error) {
      toast.error('Erro de conexão.');
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validação básica omitida aqui para simplicidade (assumindo que já está validando)
    
    setIsLoading(true);
    await handleLogin(email, password);
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4">
      <div className="absolute inset-0 z-0">
        <img src="https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=2071" alt="Nature" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-black/40 dark:bg-black/60"></div>
      </div>

      <div className="relative w-full max-w-md bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-3xl shadow-2xl p-8 border border-white/20 dark:border-gray-700">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-nature-emerald">Bem-vindo</h1>
          <p className="text-gray-600 dark:text-gray-300">Faça login para continuar</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <input 
            type="email" 
            placeholder="Email" 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
            className="w-full px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white" 
            required
          />
          <input 
            type="password" 
            placeholder="Senha" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            className="w-full px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white" 
            required
          />
          
          <div className="text-right">
            <Link to="/forgot-password" className="text-sm text-nature-emerald hover:underline">Esqueci minha senha</Link>
          </div>

          <button type="submit" disabled={isLoading} className="w-full bg-nature-emerald text-white py-3 rounded-xl font-bold hover:bg-nature-jade transition-colors disabled:opacity-50">
            {isLoading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <div className="text-center mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
          <p className="text-gray-600 dark:text-gray-400">
            Não tem conta? <Link to="/register" className="text-nature-emerald font-bold hover:underline">Cadastre-se</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;