import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you were looking for could not be found. You can head back home or visit the community prayer wall."
        action={
          <>
            <Button asChild variant="outline">
              <Link to="/">Go Home</Link>
            </Button>
            <Button asChild>
              <Link to="/wall">Visit Prayer Wall</Link>
            </Button>
          </>
        }
      />
    </div>
  );
}
