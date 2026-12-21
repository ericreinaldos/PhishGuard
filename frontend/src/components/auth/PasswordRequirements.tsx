import { Check } from 'lucide-react';
import { checkPassword } from '@/utils/validation';
import { cn } from '@/utils/cn';

/**
 * Lista de requisitos de la contraseña, marcados a medida que se cumplen.
 * La comparten el registro y el restablecimiento de contraseña.
 */
export function PasswordRequirements({ password }: { password: string }) {
  return (
    <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Requisitos de la contraseña">
      {checkPassword(password).map((c) => (
        <li key={c.label} className={cn('flex items-center gap-1.5 text-xs transition-colors', c.passed ? 'text-safe' : 'text-subtle')}>
          <Check className={cn('h-3.5 w-3.5', !c.passed && 'opacity-40')} aria-hidden />
          {c.label}
          <span className="sr-only">{c.passed ? '(cumplido)' : '(pendiente)'}</span>
        </li>
      ))}
    </ul>
  );
}
