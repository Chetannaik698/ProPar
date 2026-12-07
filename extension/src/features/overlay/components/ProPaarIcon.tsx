import { motion, useReducedMotion } from 'framer-motion';
import { ProPaarMark } from '../../prompt-analysis/components/ProPaarMark';

interface ProPaarIconProps {
  isOpen: boolean;
  isDark?: boolean;
  onClick: () => void;
}

export function ProPaarIcon({ isOpen, isDark = false, onClick }: ProPaarIconProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.button
      animate={{
        opacity: 1,
        scale: reduceMotion ? 1 : 0.98,
      }}
      aria-controls="propaar-popup"
      aria-expanded={isOpen}
      aria-haspopup="dialog"
      aria-label="Add context with ProPaar"
      title="Add context with ProPaar"
      className="propaar-icon"
      initial={{ opacity: 0, scale: 0.98 }}
      exit={{ opacity: 0, scale: 0.98 }}
      onClick={onClick}
      style={{
        position: 'relative',
        top: 0,
        left: 0,
        width: 36,
        height: 36,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2147483647,
      }}
      transition={{
        duration: reduceMotion ? 0 : 0.15,
        ease: 'easeOut',
      }}
      type="button"
      whileHover={reduceMotion ? undefined : { scale: 1.05 }}
      whileTap={reduceMotion ? undefined : { scale: 0.95 }}
    >
      <ProPaarMark className="h-[20px] w-[20px]" isDark={isDark} />
    </motion.button>
  );
}
