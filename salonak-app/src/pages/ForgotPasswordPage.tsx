import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { Scissors, Mail, ArrowRight, Loader2, CheckCircle, KeyRound, Lock, RefreshCw } from 'lucide-react';
import { ar } from '@/lib/translations';
import { 
  forgotPasswordSchema, 
  ForgotPasswordFormValues,
  verifyOTPSchema,
  VerifyOTPFormValues,
  newPasswordSchema,
  NewPasswordFormValues
} from '@/lib/schemas';

type Step = 'email' | 'otp' | 'password' | 'success';

const ForgotPasswordPage = () => {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);
  const navigate = useNavigate();
  const { forgotPassword, verifyOTP, resetPassword } = useAuth();

  // Countdown timer for resend
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => setResendCountdown(resendCountdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  // Email form
  const emailForm = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
    mode: 'onBlur',
  });

  // OTP form
  const otpForm = useForm<VerifyOTPFormValues>({
    resolver: zodResolver(verifyOTPSchema),
    defaultValues: { otp: '' },
    mode: 'onBlur',
  });

  // Password form
  const passwordForm = useForm<NewPasswordFormValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
    mode: 'onBlur',
  });

  // Handle email submission
  const onEmailSubmit = async (data: ForgotPasswordFormValues) => {
    const result = await forgotPassword(data.email);
    if (result.success) {
      setEmail(data.email);
      setStep('otp');
      setResendCountdown(60); // 60 seconds before allowing resend
    }
  };

  // Handle OTP verification
  const onOTPSubmit = async (data: VerifyOTPFormValues) => {
    const result = await verifyOTP(email, data.otp);
    if (result.success && result.resetToken) {
      setResetToken(result.resetToken);
      setStep('password');
    }
  };

  // Handle password reset
  const onPasswordSubmit = async (data: NewPasswordFormValues) => {
    const result = await resetPassword(resetToken, data.password);
    if (result.success) {
      setStep('success');
    }
  };

  // Handle resend OTP
  const handleResendOTP = async () => {
    if (resendCountdown > 0) return;
    const result = await forgotPassword(email);
    if (result.success) {
      setResendCountdown(60);
      otpForm.reset();
    }
  };

  // Step indicator component
  const StepIndicator = () => (
    <div className="flex items-center justify-center gap-2 mb-6">
      {['email', 'otp', 'password'].map((s, index) => {
        const isActive = step === s;
        const isPast = 
          (s === 'email' && (step === 'otp' || step === 'password' || step === 'success')) ||
          (s === 'otp' && (step === 'password' || step === 'success')) ||
          (s === 'password' && step === 'success');
        
        return (
          <React.Fragment key={s}>
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-300 ${
                isActive
                  ? 'bg-primary text-primary-foreground scale-110'
                  : isPast
                  ? 'bg-success text-white'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {isPast ? <CheckCircle className="w-4 h-4" /> : index + 1}
            </div>
            {index < 2 && (
              <div
                className={`w-12 h-1 rounded transition-all duration-300 ${
                  isPast ? 'bg-success' : 'bg-muted'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );

  // Success state
  if (step === 'success') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="w-full max-w-md animate-fade-in">
          <Card className="border-0 shadow-lg text-center">
            <CardContent className="pt-8 pb-8">
              <div className="w-20 h-20 bg-gradient-to-br from-success/20 to-success/10 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce">
                <CheckCircle className="w-10 h-10 text-success" />
              </div>
              <h2 className="text-2xl font-bold text-foreground mb-3">{ar.passwordReset}</h2>
              <p className="text-muted-foreground mb-8 leading-relaxed">
                {ar.passwordResetSuccess}
              </p>
              <Button 
                onClick={() => navigate('/login')}
                className="w-full h-12 text-base font-semibold transition-all duration-300 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary"
              >
                {ar.signIn}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md animate-fade-in">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-br from-primary to-primary/80 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-primary/20">
            <Scissors className="w-8 h-8 text-primary-foreground" />
          </div>
        </div>

        <Card className="border-0 shadow-lg">
          <CardHeader className="space-y-1 pb-4">
            <StepIndicator />
            <CardTitle className="text-2xl font-bold text-center">
              {step === 'email' && ar.forgotPasswordTitle}
              {step === 'otp' && ar.enterOTP}
              {step === 'password' && ar.enterNewPassword}
            </CardTitle>
            <CardDescription className="text-center">
              {step === 'email' && ar.forgotPasswordDesc}
              {step === 'otp' && (
                <>
                  {ar.otpSentTo} <strong className="text-foreground">{email}</strong>
                </>
              )}
              {step === 'password' && ar.passwordRequirements}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {/* Email Step */}
            {step === 'email' && (
              <Form {...emailForm}>
                <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-4">
                  <FormField
                    control={emailForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ar.email}</FormLabel>
                        <div className="relative">
                          <Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none z-10" />
                          <FormControl>
                            <Input
                              {...field}
                              type="email"
                              placeholder="name@salonak.com"
                              className="pr-10 h-12"
                              dir="ltr"
                              autoComplete="email"
                            />
                          </FormControl>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button 
                    type="submit" 
                    className="w-full h-12 text-base font-semibold transition-all duration-300"
                    disabled={emailForm.formState.isSubmitting}
                  >
                    {emailForm.formState.isSubmitting ? (
                      <>
                        <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                        {ar.sending}
                      </>
                    ) : (
                      ar.sendOTP
                    )}
                  </Button>

                  <Link to="/login">
                    <Button variant="ghost" className="w-full h-12 transition-all duration-300">
                      <ArrowRight className="ml-2 h-4 w-4" />
                      {ar.backToLogin}
                    </Button>
                  </Link>
                </form>
              </Form>
            )}

            {/* OTP Step */}
            {step === 'otp' && (
              <Form {...otpForm}>
                <form onSubmit={otpForm.handleSubmit(onOTPSubmit)} className="space-y-4">
                  <FormField
                    control={otpForm.control}
                    name="otp"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ar.enterOTP}</FormLabel>
                        <div className="relative">
                          <KeyRound className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none z-10" />
                          <FormControl>
                            <Input
                              {...field}
                              type="text"
                              placeholder="000000"
                              className="pr-10 h-14 text-center text-2xl font-mono tracking-[0.5em]"
                              dir="ltr"
                              maxLength={6}
                              autoComplete="one-time-code"
                            />
                          </FormControl>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button 
                    type="submit" 
                    className="w-full h-12 text-base font-semibold transition-all duration-300"
                    disabled={otpForm.formState.isSubmitting}
                  >
                    {otpForm.formState.isSubmitting ? (
                      <>
                        <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                        {ar.verifying}
                      </>
                    ) : (
                      ar.verifyOTP
                    )}
                  </Button>

                  {/* Resend OTP */}
                  <div className="text-center">
                    {resendCountdown > 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {ar.resendIn} <span className="font-mono font-bold text-primary">{resendCountdown}</span> {ar.seconds}
                      </p>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        className="text-primary hover:text-primary/80"
                        onClick={handleResendOTP}
                      >
                        <RefreshCw className="ml-2 h-4 w-4" />
                        {ar.resendOTP}
                      </Button>
                    )}
                  </div>

                  <Button 
                    type="button"
                    variant="ghost" 
                    className="w-full h-12 transition-all duration-300"
                    onClick={() => {
                      setStep('email');
                      otpForm.reset();
                    }}
                  >
                    <ArrowRight className="ml-2 h-4 w-4" />
                    {ar.backToLogin}
                  </Button>
                </form>
              </Form>
            )}

            {/* Password Step */}
            {step === 'password' && (
              <Form {...passwordForm}>
                <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-4">
                  <FormField
                    control={passwordForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ar.newPassword}</FormLabel>
                        <div className="relative">
                          <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none z-10" />
                          <FormControl>
                            <Input
                              {...field}
                              type="password"
                              placeholder="••••••••"
                              className="pr-10 h-12"
                              dir="ltr"
                              autoComplete="new-password"
                            />
                          </FormControl>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={passwordForm.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{ar.confirmPassword}</FormLabel>
                        <div className="relative">
                          <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none z-10" />
                          <FormControl>
                            <Input
                              {...field}
                              type="password"
                              placeholder="••••••••"
                              className="pr-10 h-12"
                              dir="ltr"
                              autoComplete="new-password"
                            />
                          </FormControl>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button 
                    type="submit" 
                    className="w-full h-12 text-base font-semibold transition-all duration-300"
                    disabled={passwordForm.formState.isSubmitting}
                  >
                    {passwordForm.formState.isSubmitting ? (
                      <>
                        <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                        {ar.resetting}
                      </>
                    ) : (
                      ar.resetPassword
                    )}
                  </Button>
                </form>
              </Form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
