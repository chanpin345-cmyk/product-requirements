'use client';

import { useState, useEffect, useCallback } from 'react';
import { X, ChevronRight, ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface GuideStep {
  target?: string;
  title: string;
  content: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
}

interface OnboardingGuideProps {
  guideId: string;
  steps: GuideStep[];
}

const GUIDE_DISMISSED_KEY = 'rwa-guide-dismissed';

export function OnboardingGuide({ guideId, steps }: OnboardingGuideProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const dismissed = localStorage.getItem(`${GUIDE_DISMISSED_KEY}-${guideId}`);
    if (!dismissed) {
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [guideId]);

  const dismiss = useCallback(() => {
    setVisible(false);
    localStorage.setItem(`${GUIDE_DISMISSED_KEY}-${guideId}`, 'true');
  }, [guideId]);

  const next = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      dismiss();
    }
  };

  const prev = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  if (!mounted || !visible) return null;

  const step = steps[currentStep];

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/20 pointer-events-auto" onClick={dismiss} />
      
      {/* Guide Card */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto
        w-[400px] max-w-[90vw] bg-card border border-border rounded-lg shadow-xl p-5">
        <button onClick={dismiss} className="absolute top-3 right-3 text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
        
        <div className="flex items-center gap-2 mb-3">
          <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
            {currentStep + 1}
          </div>
          <h3 className="font-semibold text-foreground">{step.title}</h3>
        </div>
        
        <p className="text-sm text-muted-foreground leading-relaxed mb-4">{step.content}</p>
        
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{currentStep + 1} / {steps.length}</span>
          <div className="flex gap-2">
            {currentStep > 0 && (
              <Button variant="outline" size="sm" onClick={prev}>
                <ChevronLeft className="h-3 w-3 mr-1" />上一步
              </Button>
            )}
            <Button size="sm" onClick={next}>
              {currentStep < steps.length - 1 ? (
                <>下一步<ChevronRight className="h-3 w-3 ml-1" /></>
              ) : (
                '完成'
              )}
            </Button>
          </div>
        </div>

        {/* Progress dots */}
        <div className="flex justify-center gap-1.5 mt-3">
          {steps.map((_, i) => (
            <div key={i} className={`h-1.5 rounded-full transition-all ${
              i === currentStep ? 'w-4 bg-primary' : 'w-1.5 bg-muted'
            }`} />
          ))}
        </div>
      </div>
    </div>
  );
}
