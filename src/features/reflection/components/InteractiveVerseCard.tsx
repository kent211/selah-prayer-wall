import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, HandHeart } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SELAH_VERSES } from '@/lib/constants';

interface InteractiveVerseCardProps {
  verseIndex: number;
  onPrayWithVerse: (verseReference: string) => void;
}

/**
 * Calm Scripture reflection card synchronized 1:1 with the interactive 3D Open Bible.
 * Auto-rotates every 3 minutes via HomePage and updates smoothly whenever a Bible page turns.
 */
export function InteractiveVerseCard({
  verseIndex,
  onPrayWithVerse,
}: InteractiveVerseCardProps) {
  const [copied, setCopied] = useState(false);

  const currentVerse = SELAH_VERSES[verseIndex] ?? SELAH_VERSES[0];

  const handleCopy = async () => {
    const formatted = `"${currentVerse.text}" — ${currentVerse.reference}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(formatted);
      }
      setCopied(true);
      toast.success('Verse copied to share with someone.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast('Select and copy the verse text above.');
    }
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentVerse.reference}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#378A8B]">
              {currentVerse.reference}
            </span>
            <span className="rounded-full bg-blossom-soft px-2.5 py-0.5 text-[10px] font-semibold text-blossom-foreground">
              {currentVerse.topic}
            </span>
          </div>

          <blockquote className="mt-3 font-serif text-lg italic leading-relaxed text-foreground sm:text-[1.15rem]">
            &ldquo;{currentVerse.text}&rdquo;
          </blockquote>

          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
            {currentVerse.prompt}
          </p>
        </motion.div>
      </AnimatePresence>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border/75 pt-4">
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label="Copy verse"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-leaf-foreground" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              Copy verse
            </>
          )}
        </button>

        <Button
          size="sm"
          onClick={() => onPrayWithVerse(currentVerse.reference)}
          className="btn-tactile-glow rounded-full bg-[#378A8B] px-4 text-xs font-semibold text-white hover:bg-[#2C7273]"
        >
          <HandHeart className="h-3.5 w-3.5" aria-hidden="true" />
          Pray with this
        </Button>
      </div>
    </div>
  );
}
