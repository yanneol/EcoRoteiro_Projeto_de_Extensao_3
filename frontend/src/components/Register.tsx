import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';

const Register: React.FC = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [isLoading, setIsLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const response = await fetch('http://localhost:8000/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            email: formData.email, 
            password: formData.password,
            name: formData.name 
        }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.detail || 'Erro ao cadastrar');
      }
      
      toast.success('Cadastro realizado! Faça login.');
      navigate('/login');
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || 'Erro ao conectar com o servidor.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative">
      <div className="absolute inset-0 z-0">
        <img 
          src="https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=2071&q=80" 
          alt="Nature" 
          className="w-full h-full object-cover" 
        />
        <div className="absolute inset-0 bg-black/40 dark:bg-black/60"></div>
      </div>

      <div className="relative w-full max-w-md bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm p-8 rounded-3xl shadow-2xl border border-white/20 dark:border-gray-700">
        <h2 className="text-3xl font-bold text-center text-nature-emerald mb-6">Criar Conta</h2>
        
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Nome</label>
            <input 
              type="text" 
              placeholder="Seu nome completo" 
              value={formData.name} 
              onChange={e => setFormData({...formData, name: e.target.value})} 
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white outline-none focus:border-nature-emerald" 
              required 
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">E-mail</label>
            <input 
              type="email" 
              placeholder="seu@email.com" 
              value={formData.email} 
              onChange={e => setFormData({...formData, email: e.target.value})} 
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white outline-none focus:border-nature-emerald" 
              required 
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Senha</label>
            <input 
              type="password" 
              placeholder="••••••••" 
              value={formData.password} 
              onChange={e => setFormData({...formData, password: e.target.value})} 
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white outline-none focus:border-nature-emerald" 
              required 
            />
          </div>

          <button 
            type="submit" 
            disabled={isLoading} 
            className="w-full bg-nature-emerald text-white py-3 rounded-xl font-bold hover:bg-nature-jade transition-colors disabled:opacity-50 mt-6"
          >
            {isLoading ? 'Criando...' : 'Cadastrar'}
          </button>
        </form>
        
        <p className="text-center mt-6 text-gray-600 dark:text-gray-400">
          Já tem conta? <Link to="/login" className="text-nature-emerald hover:underline font-semibold">Faça Login</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;