import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isStaffRole } from '@sevasadan/shared';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { useGoogleSignIn } from '@/lib/auth-api';
import { useAuthStore } from '@/lib/auth-store';
import { describeError } from '@/lib/error-message';

export function StaffLoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const signIn = useGoogleSignIn();

  if (user && isStaffRole(user.role)) return <Navigate to="/admin" replace />;

  return (
    <section className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-display text-4xl font-bold">{t('auth.staff.title')}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{t('auth.staff.lead')}</p>
      <div className="mt-8">
        <GoogleSignInButton
          onCredential={(credential) =>
            signIn.mutate(credential, { onSuccess: () => navigate('/admin', { replace: true }) })
          }
        />
        {signIn.isPending ? (
          <p role="status" className="mt-4 text-muted-foreground">
            {t('auth.staff.signingIn')}
          </p>
        ) : null}
        {signIn.isError ? (
          <p role="alert" className="mt-4 text-danger">
            {describeError(signIn.error, t)}
          </p>
        ) : null}
      </div>
    </section>
  );
}
