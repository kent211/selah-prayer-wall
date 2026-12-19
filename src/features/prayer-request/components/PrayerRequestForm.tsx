import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { EyeOff, Info, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  MAX_NAME_LENGTH,
  MAX_PRAYER_LENGTH,
  MIN_PRAYER_LENGTH,
  PRAYER_CATEGORIES,
} from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { PrayerCategory, PrayerRequestView } from '@/types/prayer';
import {
  prayerRequestSchema,
  type PrayerRequestFormInput,
  type PrayerRequestFormValues,
} from '../schemas/prayerRequestSchema';

interface PrayerRequestFormProps {
  initialCategory?: PrayerCategory | null;
  initialContent?: string;
  initialAnonymous?: boolean;
  onSubmitPrayer: (values: PrayerRequestFormValues) => Promise<PrayerRequestView>;
  onSuccess: (created: PrayerRequestView) => void;
  onCancel: () => void;
}

export function PrayerRequestForm({
  initialCategory,
  initialContent = '',
  initialAnonymous = false,
  onSubmitPrayer,
  onSuccess,
  onCancel,
}: PrayerRequestFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<PrayerRequestFormInput>({
    resolver: zodResolver(prayerRequestSchema),
    mode: 'onTouched',
    defaultValues: {
      isAnonymous: initialAnonymous,
      displayName: '',
      category: initialCategory ?? 'Health',
      content: initialContent,
      website: '',
    },
  });

  useEffect(() => {
    if (initialCategory) {
      setValue('category', initialCategory, { shouldValidate: false });
    }
  }, [initialCategory, setValue]);

  useEffect(() => {
    if (initialContent) {
      setValue('content', initialContent, { shouldValidate: false });
    }
  }, [initialContent, setValue]);

  useEffect(() => {
    setValue('isAnonymous', initialAnonymous, { shouldValidate: false });
  }, [initialAnonymous, setValue]);

  const isAnonymous = watch('isAnonymous');
  const contentValue = watch('content') ?? '';
  const characterCount = contentValue.length;
  const isOverLimit = characterCount > MAX_PRAYER_LENGTH;
  const isNearLimit = characterCount >= MAX_PRAYER_LENGTH - 100 && !isOverLimit;

  const onValidSubmit = async (rawValues: PrayerRequestFormInput) => {
    if (submitLockRef.current) {
      return;
    }
    submitLockRef.current = true;
    setFormError(null);

    const parsed = prayerRequestSchema.safeParse(rawValues);
    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ??
          'Please review your prayer request and try again.',
      );
      submitLockRef.current = false;
      return;
    }

    const values: PrayerRequestFormValues = parsed.data;

    try {
      const created = await onSubmitPrayer({
        ...values,
        displayName: values.isAnonymous ? '' : values.displayName,
      });
      onSuccess(created);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'We could not share your prayer request right now. Please try again.',
      );
    } finally {
      submitLockRef.current = false;
    }
  };

  return (
    <form onSubmit={handleSubmit(onValidSubmit)} noValidate className="space-y-4">
      {/* Anonymous Toggle */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface-subtle/60 px-3.5 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <EyeOff className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <Label
              htmlFor="anonymous-toggle"
              className="cursor-pointer text-sm font-medium text-foreground"
            >
              Share anonymously
            </Label>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Your name will not be displayed publicly or stored with this request.
          </p>
        </div>
        <Controller
          control={control}
          name="isAnonymous"
          render={({ field }) => (
            <Switch
              id="anonymous-toggle"
              checked={field.value}
              onCheckedChange={(checked) => {
                field.onChange(checked);
                if (checked) {
                  setValue('displayName', '', { shouldValidate: false });
                  clearErrors('displayName');
                }
              }}
              aria-describedby="anonymous-helper"
            />
          )}
        />
        <span id="anonymous-helper" className="sr-only">
          Toggle to hide your name and submit your request anonymously.
        </span>
      </div>

      {/* Name & Category side-by-side for zero-scroll comfort */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="display-name">Name or nickname</Label>
            <span className="text-[11px] text-muted-foreground">
              {isAnonymous ? 'Hidden' : 'Required'}
            </span>
          </div>
          <Input
            id="display-name"
            placeholder={isAnonymous ? 'Posting anonymously' : 'e.g., Josh or Hannah'}
            disabled={isAnonymous || isSubmitting}
            maxLength={MAX_NAME_LENGTH + 10}
            aria-invalid={Boolean(errors.displayName)}
            aria-describedby={errors.displayName ? 'display-name-error' : undefined}
            {...register('displayName')}
          />
          {errors.displayName ? (
            <p
              id="display-name-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {errors.displayName.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prayer-category">Category</Label>
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={isSubmitting}
              >
                <SelectTrigger
                  id="prayer-category"
                  aria-invalid={Boolean(errors.category)}
                  aria-describedby={errors.category ? 'category-error' : undefined}
                >
                  <SelectValue placeholder="Choose a category" />
                </SelectTrigger>
                <SelectContent>
                  {PRAYER_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.category ? (
            <p
              id="category-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {errors.category.message}
            </p>
          ) : null}
        </div>
      </div>

      {/* Prayer Request Description */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="prayer-content">How can we pray with you?</Label>
          <span
            id="prayer-character-count"
            className={cn(
              'text-xs tabular-nums',
              isOverLimit
                ? 'font-medium text-destructive'
                : isNearLimit
                  ? 'font-medium text-accent-foreground'
                  : 'text-muted-foreground',
            )}
          >
            {characterCount} / {MAX_PRAYER_LENGTH}
          </span>
        </div>
        <Textarea
          id="prayer-content"
          rows={4}
          placeholder="Share what is on your heart and how our church family can pray with you..."
          disabled={isSubmitting}
          aria-invalid={Boolean(errors.content)}
          aria-describedby={
            errors.content
              ? 'prayer-content-error prayer-character-count'
              : 'prayer-content-hint prayer-character-count'
          }
          className="min-h-[112px]"
          {...register('content')}
        />
        {errors.content ? (
          <p
            id="prayer-content-error"
            role="alert"
            className="text-xs font-medium text-destructive"
          >
            {errors.content.message}
          </p>
        ) : (
          <p id="prayer-content-hint" className="text-xs text-muted-foreground">
            At least {MIN_PRAYER_LENGTH} characters. You can mark it answered or
            delete it anytime.
          </p>
        )}
      </div>

      {/* Silent honeypot field */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website-field">Website</label>
        <input
          id="website-field"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register('website')}
        />
      </div>

      {/* Compact privacy reminder */}
      <div className="flex items-start gap-2 rounded-lg bg-primary-soft/60 px-3 py-2.5 text-xs leading-relaxed text-primary">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <p>
          Public requests are visible to the church community. Avoid sharing
          phone numbers, addresses, or private personal details.
        </p>
      </div>

      {formError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/25 bg-destructive-soft px-3.5 py-2.5 text-sm text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Sharing request...
            </>
          ) : (
            'Share Prayer Request'
          )}
        </Button>
      </div>
    </form>
  );
}
