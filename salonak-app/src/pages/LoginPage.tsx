import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { Scissors, Mail, Lock, Loader2 } from 'lucide-react';
import { ar } from '@/lib/translations';
import { loginSchema, LoginFormValues } from '@/lib/schemas';
import { utilsApi } from '@/lib/ipc-api';
import logo from '@/assets/logo.png';

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [isDev, setIsDev] = useState(false);

  useEffect(() => {
    const checkMode = async () => {
      try {
        const devMode = await utilsApi.isDev();
        setIsDev(devMode);
      } catch (error) {
        console.error('Failed to check dev mode:', error);
      }
    };
    checkMode();
  }, []);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onBlur',
  });

  const { formState: { isSubmitting } } = form;

  const onSubmit = async (data: LoginFormValues) => {
    const result = await login(data.email, data.password);
    if (result.success) navigate('/');
  };

  return (
    <div className="min-h-screen w-full flex bg-white font-sans overflow-hidden">
      {/* Left Side: Brand Visual (Professional Column) */}
      <div className="hidden lg:flex lg:w-[40%] xl:w-[45%] relative bg-[#0a0a0a] items-center justify-center p-12 overflow-hidden">
        {/* Abstract background elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-accent/20 rounded-full blur-[160px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-primary/20 rounded-full blur-[160px] animate-pulse" />
        
        <div className="relative z-10 max-w-[400px] text-center lg:text-right">
          <div className="mb-12 inline-block">
             <div className="w-32 h-32 bg-white/5 rounded-[2.5rem] backdrop-blur-xl flex items-center justify-center p-5 shadow-2xl border border-white/10 group overflow-hidden">
               <img src={logo} alt="صالونك" className="w-full h-full object-contain transform group-hover:scale-110 transition-transform duration-700" />
             </div>
          </div>
          
          <h2 className="text-5xl font-black text-white tracking-tighter mb-6 leading-[0.95]">
            <span className="text-transparent bg-clip-text bg-gradient-to-l from-accent to-accent/50">صالونك</span>
          </h2>
          
          <div className="space-y-4">
            <p className="text-white/40 text-lg font-medium leading-relaxed tracking-tight">
              {ar.professionalDashboard}
            </p>
            <div className="h-1 w-20 bg-accent rounded-full ml-auto"></div>
          </div>
          
          <div className="mt-20 flex items-center justify-end gap-6 text-white/20">
             <div className="text-[10px] uppercase tracking-[0.4em] font-bold">Precision</div>
             <div className="w-2 h-2 rounded-full bg-white/10"></div>
             <div className="text-[10px] uppercase tracking-[0.4em] font-bold">Innovation</div>
          </div>
        </div>
        
        {/* Animated grid overlay */}
        <div className="absolute inset-0 opacity-[0.03] bg-[radial-gradient(#fff_1px,transparent_1px)] bg-[size:40px_40px]"></div>
      </div>

      {/* Right Side: Login Form (Clean minimalist area) */}
      <div className="w-full lg:w-[60%] xl:w-[55%] flex flex-col items-center justify-center p-8 md:p-12 lg:p-24 bg-slate-50 relative">
        <div className="w-full max-w-[420px] animate-fade-in">
          {/* Mobile-only logo */}
          <div className="lg:hidden flex flex-col items-center mb-10">
            <div className="w-20 h-20 bg-white rounded-3xl shadow-xl flex items-center justify-center p-3 mb-4 border border-slate-100">
               <img src={logo} alt="صالونك" className="w-full h-full object-contain" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">صالون<span className="text-accent">ك</span></h1>
          </div>

          <div className="mb-12">
            <h3 className="text-3xl font-black text-slate-900 mb-2">{ar.welcomeBack}</h3>
            <p className="text-slate-400 font-medium leading-relaxed">
              {ar.enterCredentials}
            </p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel className="text-slate-900 text-xs font-black uppercase tracking-widest flex items-center gap-2">
                        <Mail className="w-3 h-3 text-accent" />
                        {ar.email}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="email"
                          placeholder="name@salonak.com"
                          className="h-14 bg-white border-slate-200 text-slate-900 placeholder:text-slate-300 focus:border-accent ring-0 rounded-2xl transition-all font-medium border-2 shadow-sm"
                          dir="ltr"
                          autoComplete="email"
                        />
                      </FormControl>
                      <FormMessage className="text-[10px] text-red-500 font-bold uppercase tracking-wide" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <div className="flex justify-between items-center">
                        <FormLabel className="text-slate-900 text-xs font-black uppercase tracking-widest flex items-center gap-2">
                          <Lock className="w-3 h-3 text-accent" />
                          {ar.password}
                        </FormLabel>
                        <Link 
                          to="/forgot-password" 
                          className="text-[11px] text-accent font-black hover:text-accent/70 transition-colors uppercase tracking-tight"
                        >
                          {ar.forgotPassword}
                        </Link>
                      </div>
                      <FormControl>
                        <Input
                          {...field}
                          type="password"
                          placeholder="••••••••"
                          className="h-14 bg-white border-slate-200 text-slate-900 placeholder:text-slate-300 focus:border-accent ring-0 rounded-2xl transition-all font-medium border-2 shadow-sm"
                          dir="ltr"
                          autoComplete="current-password"
                        />
                      </FormControl>
                      <FormMessage className="text-[10px] text-red-500 font-bold uppercase tracking-wide" />
                    </FormItem>
                  )}
                />
              </div>

              <Button 
                type="submit" 
                className="w-full h-15 text-md font-black bg-[#0a0a0a] hover:bg-slate-800 text-white rounded-2xl transition-all duration-300 transform active:scale-[0.98] shadow-2xl shadow-slate-200"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <div className="flex items-center gap-3">
                    <Loader2 className="h-5 w-5 animate-spin text-accent" />
                    <span className="uppercase tracking-widest">{ar.signingIn}</span>
                  </div>
                ) : (
                  <span className="uppercase tracking-widest">{ar.signIn}</span>
                )}
              </Button>
            </form>
          </Form>

          {isDev && (
            <div className="mt-12 flex flex-col items-start gap-4">
               <div className="h-[1px] w-full bg-slate-100"></div>
               <Link 
                  to="/register" 
                  className="text-slate-400 hover:text-accent transition-all font-black text-xs uppercase tracking-[0.2em] flex items-center gap-3 group"
                >
                  <span className="w-2 h-2 rounded-full border-2 border-slate-200 group-hover:border-accent transition-colors"></span>
                  {ar.createAccount}
                </Link>
            </div>
          )}
        </div>
        
        {/* Footer info */}
        <div className="absolute bottom-10 left-0 right-0 flex justify-center text-slate-300 text-[9px] font-black uppercase tracking-[0.5em] pointer-events-none">
           Built for Professional Excellence
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
