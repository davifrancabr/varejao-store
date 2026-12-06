import { Spinner } from '@/components/ui/spinner';

export function SplashScreen() {
  return (
    <div className="splash">
      <span className="brand-mark brand-mark-large" aria-hidden="true">
        V
      </span>
      <Spinner label="Abrindo o back-office" />
    </div>
  );
}
