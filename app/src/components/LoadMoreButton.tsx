'use client';

type LoadMoreButtonProps = {
  onClick: () => void;
  isLoading: boolean;
  label: string; // lu par les lecteurs d'écran (le bouton n'affiche que « + »)
  className?: string; // marges autour du bouton (ex. "mt-8")
};

/**
 * @brief bouton rond « + » qui charge la suite d'une liste
 * @details lisible sur fond clair comme sur fond violet ; au focus clavier il prend le style du survol
 */
export default function LoadMoreButton({ onClick, isLoading, label, className = '' }: LoadMoreButtonProps) {
  return (
    <div className={`flex justify-center ${className}`}>
      <button
        type="button"
        onClick={onClick}
        disabled={isLoading}
        aria-label={label}
        aria-busy={isLoading}
        className="flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-purple bg-lavender text-xl font-bold text-purple enabled:hover:border-lavender enabled:hover:bg-purple enabled:hover:text-lavender focus-visible:border-lavender focus-visible:bg-purple focus-visible:text-lavender focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? '...' : '+'}
      </button>
    </div>
  );
}
