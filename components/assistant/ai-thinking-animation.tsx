'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, Check, Loader2 } from 'lucide-react';

const steps = [
  'Understanding your question',
  'Searching railway knowledge base',
  'Retrieving relevant documents',
  'Analyzing railway rules and policies',
  'Preparing your response',
];

export function AIThinkingAnimation() {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    setCurrentStep(0);

    const timer = setInterval(() => {
      setCurrentStep((prev) =>
        prev < steps.length - 1 ? prev + 1 : prev
      );
    }, 1800);

    return () => clearInterval(timer);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex items-start gap-3 py-2"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B2545] text-white">
        <Bot size={17} />
      </div>

      <div className="min-w-0">
        <p className="mb-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
          RailVision AI
        </p>

        <div className="space-y-2">
          {steps.map((step, index) => {
            const completed = index < currentStep;
            const active = index === currentStep;
            const visible = index <= currentStep;

            return (
              <AnimatePresence key={step}>
                {visible && (
                  <motion.div
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.25 }}
                    className="flex items-center gap-2"
                  >
                    {completed ? (
                      <Check
                        size={13}
                        className="text-emerald-500"
                      />
                    ) : active ? (
                      <Loader2
                        size={13}
                        className="animate-spin text-blue-500"
                      />
                    ) : null}

                    <span
                      className={`text-xs ${
                        completed
                          ? 'text-slate-400'
                          : active
                            ? 'font-medium text-slate-700 dark:text-slate-200'
                            : 'text-slate-400'
                      }`}
                    >
                      {step}{active ? '...' : ''}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}