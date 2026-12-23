import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '@/App';
import { LocalStoragePrayerRepository } from '@/services/localStoragePrayerRepository';

describe('Komunipray community prayer user flows', () => {
  beforeAll(async () => {
    await Promise.all([
      import('@/pages/HomePage'),
      import('@/pages/PrayerWallPage'),
      import('@/pages/SavedPrayersPage'),
      import('@/pages/MyPrayersPage'),
      import('@/features/prayer-request/components/SubmitPrayerDialog'),
      import('@/features/moderation/components/ReportPrayerDialog'),
      import('@/features/my-prayers/components/MarkAnsweredDialog'),
      import('@/features/my-prayers/components/DeletePrayerDialog'),
    ]);
  }, 60000);

  beforeEach(() => {
    window.history.pushState({}, '', '/');
    window.localStorage.clear();
  });

  it('supports Komunipray navigation order, category dropdown, search, non-ranking prayer interactions, reporting, and Saved Prayers', async () => {
    const user = userEvent.setup({ delay: null });
    const repo = new LocalStoragePrayerRepository();
    render(<App repository={repo} />);

    // Home page hero renders with Komunipray branding & emblem
    expect(
      await screen.findByRole(
        'heading',
        { name: /^Community\. Peace\. Prayer\.$/i },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('img', { name: /Komunipray emblem/i }).length,
    ).toBeGreaterThanOrEqual(1);

    // Primary nav order: Home, My Prayers, Prayer Wall, Saved Prayers (no Pause & Pray)
    const primaryNav = screen.getByRole('navigation', {
      name: /Primary navigation/i,
    });
    const navLinks = within(primaryNav).getAllByRole('link');
    expect(navLinks.map((el) => el.textContent?.replace(/\d+\/\d+|\d+$/g, '').trim())).toEqual([
      'Home',
      'My Prayers',
      'Prayer Wall',
      'Saved Prayers',
    ]);
    expect(
      screen.queryByRole('button', { name: /Pause & Pray/i }),
    ).not.toBeInTheDocument();

    // Auto-randomized Scripture reflection renders cleanly without requiring clicks
    expect(screen.getByText(/^Psalm 46:10$/i)).toBeInTheDocument();

    // Interactive Prayer Command Bar detects category live
    const commandInput = screen.getByRole('textbox', {
      name: /Write a prayer request or search the prayer wall/i,
    });
    await user.type(commandInput, 'wisdom for final exams');
    expect(await screen.findByText(/Suggested:/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Search wall/i }),
    ).toBeInTheDocument();

    // Navigate to Prayer Wall
    await user.click(screen.getByRole('link', { name: /Visit Prayer Wall/i }));
    expect(
      await screen.findByRole(
        'heading',
        { name: /Community Prayer Wall/i },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Hannah M\./i)).toBeInTheDocument();

    // Grid / List layout toggle works cleanly
    const listToggle = screen.getByRole('button', { name: /List view/i });
    await user.click(listToggle);
    expect(listToggle).toHaveAttribute('aria-pressed', 'true');
    const gridToggle = screen.getByRole('button', { name: /Grid view/i });
    await user.click(gridToggle);
    expect(gridToggle).toHaveAttribute('aria-pressed', 'true');

    // Search filters requests cleanly
    const searchInput = screen.getByRole('searchbox', {
      name: /Search prayer requests/i,
    });
    await user.type(searchInput, 'board exams');
    expect(screen.getByText(/Daniel/i)).toBeInTheDocument();
    expect(screen.queryByText(/Hannah M\./i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Clear search/i }));
    expect(await screen.findByText(/Hannah M\./i)).toBeInTheDocument();

    // Category dropdown filters to empty category & resets cleanly
    const categoryTrigger = screen.getByRole('combobox', {
      name: /Filter by category/i,
    });
    await user.click(categoryTrigger);
    await user.click(await screen.findByRole('option', { name: /Relationships/i }));
    expect(
      await screen.findByText(/No requests found in this category\./i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Show all requests$/i }));
    expect(await screen.findByText(/Hannah M\./i)).toBeInTheDocument();

    // Toggle "I'm Praying" & Save on the first prayer card (no public ranking counts)
    const firstCard = screen.getAllByRole('article')[0];
    const prayButton = within(firstCard).getByRole('button', {
      name: /I'm praying for/i,
    });
    await user.click(prayButton);
    expect(prayButton).toHaveAttribute('aria-pressed', 'true');

    const saveButton = within(firstCard).getByRole('button', {
      name: /Save prayer request/i,
    });
    await user.click(saveButton);
    expect(saveButton).toHaveAttribute('aria-pressed', 'true');

    // Open details (no Quiet Encouragement chips) and report a concern
    await user.click(
      within(firstCard).getByRole('button', {
        name: /Read full request|View details/i,
      }),
    );
    const detailDialog = await screen.findByRole('dialog', {}, { timeout: 10000 });
    expect(
      within(detailDialog).queryByText(/Send a quiet encouragement/i),
    ).not.toBeInTheDocument();

    await user.click(
      within(detailDialog).getByRole('button', { name: /Report concern/i }),
    );
    const reportHeading = await screen.findByRole(
      'heading',
      { name: /Report a Concern/i },
      { timeout: 10000 },
    );
    const reportDialog = reportHeading.closest('[role="dialog"]') as HTMLElement;
    await user.click(
      within(reportDialog).getByRole('button', { name: /Submit Report/i }),
    );
    expect(
      await within(detailDialog).findByText(/Reported for review/i),
    ).toBeInTheDocument();
    await user.click(
      within(detailDialog).getByRole('button', { name: /Close dialog/i }),
    );

    // Navigate to Saved Prayers view and verify the saved request appears there
    await user.click(
      within(primaryNav).getByRole('link', { name: /Saved Prayers/i }),
    );
    expect(
      await screen.findByRole(
        'heading',
        { name: /^Saved Prayers$/i },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByRole('article').length).toBe(1);
    });
  }, 60000);

  it('supports anonymous posting, My Prayers device quota, marking answered with gratitude note, and permanent delete', async () => {
    const user = userEvent.setup({ delay: null });
    const repo = new LocalStoragePrayerRepository();
    render(<App repository={repo} />);

    expect(
      await screen.findByRole(
        'heading',
        { name: /^Community\. Peace\. Prayer\.$/i },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();

    // Open Post Prayer dialog and submit anonymously
    await user.click(
      screen.getAllByRole('button', { name: /^Post a Prayer Request$/i })[0],
    );
    const submitDialog = await screen.findByRole('dialog', {}, { timeout: 20000 });

    await user.click(within(submitDialog).getByLabelText(/Post anonymously/i));
    await user.type(
      within(submitDialog).getByLabelText(/How can we pray with you\?/i),
      'Please pray for clarity and peace as I step into a new chapter this month.',
    );
    await user.click(
      within(submitDialog).getByRole('button', { name: /^Post Prayer Request$/i }),
    );
    expect(
      await within(submitDialog).findByText(
        /Your prayer request has been posted\. You are not alone\./i,
      ),
    ).toBeInTheDocument();
    await user.click(within(submitDialog).getByRole('button', { name: /^Done$/i }));

    // Navigate to My Prayers and verify 1/5 active slot usage + never shows a cold "0 praying" count
    const primaryNav = screen.getByRole('navigation', {
      name: /Primary navigation/i,
    });
    await user.click(within(primaryNav).getByRole('link', { name: /My Prayers/i }));
    expect(
      await screen.findByRole(
        'heading',
        { name: /^My Prayers$/i },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/1 of 5 active prayer requests used on this device/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Shared with the community/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/0 people/i)).not.toBeInTheDocument();

    // Mark as answered with a gratitude note
    await user.click(screen.getByRole('button', { name: /Mark Answered/i }));
    const markDialog = await screen.findByRole('dialog', {}, { timeout: 10000 });
    await user.type(
      within(markDialog).getByLabelText(/Brief gratitude note/i),
      'Thankful for clear direction!',
    );
    await user.click(
      within(markDialog).getByRole('button', { name: /^Mark as Answered$/i }),
    );
    expect(await screen.findByText(/Thankful for clear direction!/i)).toBeInTheDocument();

    // Permanently delete the answered prayer
    await user.click(screen.getByRole('button', { name: /Delete Permanently/i }));
    const deleteDialog = await screen.findByRole('dialog', {}, { timeout: 10000 });
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^Delete Permanently$/i }),
    );
    expect(
      await screen.findByText(/No answered prayers recorded yet\./i),
    ).toBeInTheDocument();
  }, 60000);
});
