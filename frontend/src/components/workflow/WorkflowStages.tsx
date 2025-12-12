import { RequestStage } from '@/types';
import { cn } from '@/lib/utils';
import { Check, X, Clock, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';

interface WorkflowStagesProps {
  stages: RequestStage[];
  compact?: boolean;
}

const stageLabels = {
  marketing: 'Marketing Review',
  contract: 'Contract Review',
  technical: 'Technical Review',
};

export function WorkflowStages({ stages, compact = false }: WorkflowStagesProps) {
  const getStatusIcon = (status: RequestStage['status']) => {
    switch (status) {
      case 'approved':
        return <Check className="h-4 w-4" />;
      case 'rejected':
        return <X className="h-4 w-4" />;
      case 'pending':
        return <Clock className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: RequestStage['status']) => {
    switch (status) {
      case 'approved':
        return 'bg-success text-success-foreground';
      case 'rejected':
        return 'bg-destructive text-destructive-foreground';
      case 'pending':
        return 'bg-warning text-warning-foreground';
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1">
        {stages.map((stage, index) => (
          <div key={stage.stage} className="flex items-center">
            <div
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-full',
                getStatusColor(stage.status)
              )}
            >
              {getStatusIcon(stage.status)}
            </div>
            {index < stages.length - 1 && (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center">
      {stages.map((stage, index) => (
        <motion.div
          key={stage.stage}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: index * 0.1 }}
          className="flex items-center"
        >
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full',
                getStatusColor(stage.status)
              )}
            >
              {getStatusIcon(stage.status)}
            </div>
            <div>
              <p className="text-sm font-medium">{stageLabels[stage.stage]}</p>
              <p className="text-xs capitalize text-muted-foreground">{stage.status}</p>
            </div>
          </div>
          {index < stages.length - 1 && (
            <div className="mx-4 hidden h-0.5 w-12 bg-border md:block" />
          )}
        </motion.div>
      ))}
    </div>
  );
}
