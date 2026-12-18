import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

async function openAccountNavigation(page) {
  const nav = page.getByRole('navigation', { name: 'Primary' });
  const toggle = nav.getByRole('button', { name: 'Toggle account menu' });
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') {
    await toggle.click();
  }
  return nav;
}

test('guests can combine catalog filters and compare two players after refresh', async ({ page }) => {
  await page.route('https://**', route => route.abort());
  await page.goto('/');

  const nav = page.getByRole('navigation', { name: 'Primary' });
  const playersNav = nav.getByRole('link', { name: 'Players', exact: true });
  const compareNav = nav.getByRole('link', { name: 'Compare', exact: true });
  const communityNav = nav.getByRole('link', { name: 'Community', exact: true });
  for (const link of [playersNav, compareNav, communityNav]) {
    await expect(link).toBeInViewport({ ratio: 1 });
  }

  const featuredComparison = page.getByRole('link', { name: 'Compare Mahomes vs. Allen', exact: true });
  const comparison = page.getByRole('table', { name: 'Player comparison' });
  const sampleStats = page.getByRole('table', { name: 'Sample quarterback stats' });
  await expect(sampleStats.getByRole('row', { name: /Passing yards/ }).getByRole('cell'))
    .toHaveText([/^\d[\d,]*$/, /^\d[\d,]*$/]);
  await expect(featuredComparison).toBeInViewport({ ratio: 1 });
  await featuredComparison.click();
  const mahomesLink = comparison.getByRole('link', { name: 'Patrick Mahomes', exact: true });
  const allenLink = comparison.getByRole('link', { name: 'Josh Allen', exact: true });
  await expect(mahomesLink).toBeVisible();
  await expect(allenLink).toBeVisible();
  const highlights = page.getByRole('region', { name: 'Matchup highlights' });
  await expect(highlights.getByText('Sample stats', { exact: true })).toBeVisible();
  await expect(highlights.getByRole('listitem')).toHaveCount(3);
  const passingHighlight = highlights.getByRole('listitem').filter({ hasText: 'Passing yards' });
  await expect(passingHighlight).toContainText('Josh Allen');
  await expect(passingHighlight).toContainText('696 more');
  await expect(compareNav).toHaveAttribute('aria-current', 'page');
  await expect(playersNav).not.toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'Back to players', exact: true }).click();

  const comparePlayers = page.getByRole('link', { name: 'Compare Players', exact: true });
  await expect(comparePlayers).toHaveAttribute('href', '/players/compare');
  const search = page.getByRole('searchbox', { name: 'Search by player name' });
  const team = page.getByRole('combobox', { name: 'Filter by Team:' });
  await team.selectOption({ label: 'Buffalo Bills' });
  await page.getByRole('button', { name: 'QB', exact: true }).click();
  await search.fill('  dIgGs  ');
  await expect(page).toHaveURL(url => (
    url.searchParams.get('team') === 'Buffalo Bills'
    && url.searchParams.get('position') === 'QB'
    && url.searchParams.get('q')?.trim() === 'dIgGs'
  ));
  await expect(page.getByText('No players match your filters.')).toBeVisible();

  await page.getByRole('button', { name: 'WR', exact: true }).click();
  await expect(team).toHaveValue('Buffalo Bills');
  const stefonDiggs = page.getByRole('link', { name: 'Stefon Diggs', exact: true });
  await expect(stefonDiggs).toBeVisible();
  await expect(page.getByRole('link', { name: 'Josh Allen', exact: true })).toHaveCount(0);
  await stefonDiggs.click();
  await page.getByRole('link', { name: 'Back to players', exact: true }).click();
  await expect(search).toHaveValue(/diggs/i);
  await expect(team).toHaveValue('Buffalo Bills');
  await expect(page.getByRole('button', { name: 'WR', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(stefonDiggs).toBeVisible();
  await page.getByRole('button', { name: 'Clear Filters' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByRole('link', { name: 'Josh Allen', exact: true })).toBeVisible();
  const rosterAction = page.getByRole('row', { name: /Josh Allen/ }).getByRole('button', { name: 'Add to Team' });
  await expect(rosterAction).toBeVisible();
  const actionBounds = await rosterAction.boundingBox();
  expect(actionBounds.x).toBeGreaterThanOrEqual(0);
  expect(actionBounds.x + actionBounds.width).toBeLessThanOrEqual(page.viewportSize().width);

  await team.selectOption('Buffalo Bills');
  await page.getByRole('button', { name: 'QB', exact: true }).click();
  await search.fill('allen');
  await comparePlayers.click();
  await expect(page.getByRole('heading', { name: 'Compare Players' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Position', exact: true })).toHaveValue('QB');
  await page.getByRole('combobox', { name: 'First player', exact: true }).selectOption({ label: 'Patrick Mahomes' });
  const secondPlayer = page.getByRole('combobox', { name: 'Second player', exact: true });
  await expect(secondPlayer.getByRole('option', { name: 'Patrick Mahomes', exact: true })).toHaveCount(0);
  await expect(secondPlayer.getByRole('option', { name: 'Stefon Diggs', exact: true })).toHaveCount(0);
  await secondPlayer.selectOption({ label: 'Josh Allen' });

  await expect(mahomesLink).toBeVisible();
  await expect(allenLink).toBeVisible();
  const mahomesHeader = comparison.getByRole('columnheader', { name: 'Patrick Mahomes, Kansas City Chiefs', exact: true });
  const allenHeader = comparison.getByRole('columnheader', { name: 'Josh Allen, Buffalo Bills', exact: true });
  await expect(mahomesHeader.getByText('KC', { exact: true })).toBeVisible();
  await expect(allenHeader.getByText('BUF', { exact: true })).toBeVisible();
  for (const column of [mahomesHeader, allenHeader]) {
    await expect.poll(() => column.locator('img').evaluate(photo => photo.naturalWidth)).toBeGreaterThan(0);
    await expect(column.getByText('QB', { exact: true })).toBeHidden();
  }
  await expect(comparison.getByRole('rowheader', { name: 'Team', exact: true })).toHaveCount(0);
  for (const metric of ['Community rankings', 'Passing', 'Rushing', 'Votes', 'Passing yards']) {
    await expect(comparison.getByRole('rowheader', { name: metric, exact: true })).toBeVisible();
  }
  for (const metric of ['Community average rank', 'Interceptions']) {
    await expect(comparison.getByRole('rowheader', { name: `${metric} Lower is better`, exact: true })).toBeVisible();
  }
  expect((await page.reload()).status()).toBe(200);
  await expect(allenLink).toBeVisible();
  const comparisonPosition = page.getByRole('combobox', { name: 'Position', exact: true });
  await comparisonPosition.selectOption('WR');
  await expect(comparison).toHaveCount(0);
  await comparisonPosition.selectOption('K');
  await page.getByRole('combobox', { name: 'First player', exact: true }).selectOption({ label: 'Justin Tucker' });
  await secondPlayer.selectOption({ label: 'Harrison Butker' });
  await expect(comparison.getByRole('rowheader', { name: 'Community rankings', exact: true })).toBeVisible();
  await expect(page.getByText('Sample stats are unavailable for these players.')).toBeVisible();
  await expect(highlights).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Logout', exact: true })).toHaveCount(0);

  await page.getByRole('link', { name: 'Back to players', exact: true }).click();
  await expect(search).toHaveValue('allen');
  await expect(team).toHaveValue('Buffalo Bills');
  await expect(page.getByRole('button', { name: 'QB', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await communityNav.click();
  await expect(page.getByRole('heading', { name: 'Community', exact: true })).toBeVisible();
  await expect(communityNav).toHaveAttribute('aria-current', 'page');

  await openAccountNavigation(page);
  const navLogin = nav.getByRole('link', { name: 'Log in', exact: true });
  const accountToggle = nav.getByRole('button', { name: 'Toggle account menu' });
  if (await accountToggle.isVisible()) {
    await navLogin.focus();
    await page.keyboard.press('Escape');
    await expect(navLogin).toBeHidden();
    await expect(accountToggle).toBeFocused();
    await openAccountNavigation(page);
  }
  await navLogin.click();
  await page.getByRole('link', { name: 'Continue as guest', exact: true }).click();
  await expect(page).toHaveURL(/\/players$/);
});

test('a reviewer can browse as a guest, sign in, and save a rank that survives refresh', async ({ page }) => {
  const account = `reviewer-${randomUUID().slice(0, 8)}`;
  const email = `${account}@example.test`;
  const password = 'LocalTestPassword123!';
  const nav = page.getByRole('navigation', { name: 'Primary' });
  const home = nav.getByRole('link', { name: 'FFRH home', exact: true });
  const shortcuts = page.getByRole('navigation', { name: 'Dashboard shortcuts' });
  const rosterSummary = page.getByRole('region', { name: 'My Team', exact: true });
  const rosterCounts = rosterSummary.locator('dd');
  const personalRankings = page.getByRole('region', { name: 'My Rankings', exact: true });

  // Keep the local smoke test independent of analytics and remote image/font hosts.
  await page.route('https://**', route => route.abort());
  await page.goto('/');
  await expect(shortcuts).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Fantasy Football Research Hub' })).toBeVisible();
  await expect(page.getByText('Compare NFL players, build your rankings, and put together your lineup.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'View source on GitHub' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Log in', exact: true })).toHaveAttribute('href', '/login');
  const communityRankings = page.getByRole('region', { name: 'Community Top 5' });
  await expect(communityRankings.getByText('Includes sample rankings.')).toBeVisible();
  const rankedPlayers = communityRankings.getByRole('link');
  await expect(rankedPlayers).toHaveCount(5);
  const playerPaths = await rankedPlayers.evaluateAll(links => links.map(link => link.getAttribute('href')));
  expect(new Set(playerPaths).size).toBe(5);
  for (const path of playerPaths) expect(path).toMatch(/^\/players\/\d+$/);

  const browsePlayers = page.getByRole('link', { name: 'Browse Players', exact: true });
  await expect(browsePlayers).toBeInViewport();
  await browsePlayers.click();
  await expect(page).toHaveURL(/\/players$/);
  await expect(page.getByRole('heading', { name: 'Player Catalog', exact: true })).toBeVisible();
  await expect(page.getByText('Portfolio demo. Player profiles and stats use sample data.')).toBeVisible();
  const otherPosition = page.getByRole('link', { name: 'Christian McCaffrey', exact: true });
  await expect(otherPosition).toBeVisible();
  await page.getByRole('button', { name: 'QB', exact: true }).click();
  await expect(otherPosition).toBeHidden();
  await page.getByRole('link', { name: 'Patrick Mahomes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Patrick Mahomes' })).toBeVisible();
  const playerSections = page.getByRole('heading', { level: 2, name: /^(Stats|Rank this player)$/ });
  await expect(playerSections).toHaveText(['Stats', 'Rank this player']);
  await expect(page.getByText('to save a ranking or post a review.')).toBeVisible();
  const rankPlayer = page.getByRole('link', { name: 'Rank Player', exact: true });
  await expect(rankPlayer).toBeInViewport();

  await page.getByRole('link', { name: 'Compare this player', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Position', exact: true })).toHaveValue('QB');
  await expect(page.getByRole('combobox', { name: 'First player', exact: true })).toHaveValue('1');
  await page.goBack();
  await expect(rankPlayer).toBeInViewport();
  await rankPlayer.click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('link', { name: 'Continue as guest', exact: true }).click();
  await expect(page).toHaveURL(/\/players\/1$/);
  await expect(playerSections).toHaveText(['Stats', 'Rank this player']);
  await rankPlayer.click();
  await page.getByRole('link', { name: 'Register here' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await page.getByLabel('Name', { exact: true }).fill(account);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  const logout = page.getByRole('button', { name: 'Logout', exact: true });

  await expect(page).toHaveURL(/\/players\/1$/);
  await expect(page.getByRole('heading', { name: 'Patrick Mahomes' })).toBeVisible();
  await expect(playerSections).toHaveText(['Rank this player', 'Stats']);

  await home.click();
  await expect(page.getByRole('heading', { name: `Welcome back, ${account}`, exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fantasy Football News & Updates' })).toHaveCount(0);
  await expect(rosterCounts).toHaveText(['0', '0', '0']);
  await expect(personalRankings.getByText('You haven’t ranked any players yet.')).toBeVisible();
  await expect(shortcuts.getByRole('link', { name: 'Compare', exact: true })).toHaveAttribute('href', '/players/compare');
  const featuredMatchup = page.getByRole('region', { name: 'Featured QB matchup', exact: true });
  await expect(featuredMatchup.getByRole('table', { name: 'Sample quarterback stats' })).toBeVisible();
  const compareMatchup = featuredMatchup.getByRole('link', { name: 'Compare Mahomes vs. Allen', exact: true });
  await expect(compareMatchup).toBeInViewport({ ratio: 1 });
  await compareMatchup.click();
  const comparisonTable = page.getByRole('table', { name: 'Player comparison' });
  await expect(comparisonTable.getByRole('link', { name: 'Patrick Mahomes', exact: true })).toBeVisible();
  await expect(comparisonTable.getByRole('link', { name: 'Josh Allen', exact: true })).toBeVisible();

  await page.goto('/players/1');
  await expect(rankPlayer).toBeInViewport();
  await rankPlayer.click();
  const rankField = page.getByLabel('Rank', { exact: true });
  const saveRanking = page.getByRole('button', { name: 'Save ranking' });
  await expect(rankField).toBeEnabled();
  await expect(rankField).toBeInViewport();
  await rankField.fill('3');
  await saveRanking.click();
  await expect(page.getByText('Your saved rank is 3.', { exact: true })).toBeVisible();

  const reload = await page.reload();
  expect(reload.status()).toBe(200);
  await expect(rankField).toHaveValue('3');
  await expect(page.getByText('Your saved rank is 3.', { exact: true })).toBeVisible();

  await rankField.fill('6');
  await saveRanking.click();
  await expect(page.getByText('Your saved rank is 6.', { exact: true })).toBeVisible();

  await page.goto('/players');
  await otherPosition.click();
  await rankField.fill('7');
  await saveRanking.click();
  await expect(page.getByText('Your saved rank is 7.', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'View My Rankings', exact: true }).click();
  const rankingsBoard = page.getByRole('region', { name: 'My Rankings' });
  const rankedPlayer = rankingsBoard.getByRole('link', { name: 'Patrick Mahomes', exact: true });
  const boardPlayers = rankingsBoard.getByRole('table').getByRole('link');
  const mahomesRow = rankingsBoard.getByRole('row').filter({
    has: page.getByRole('link', { name: 'Patrick Mahomes', exact: true }),
  });
  await expect(boardPlayers).toHaveText(['Patrick Mahomes', 'Christian McCaffrey']);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  const boardUrl = page.url();

  const profileOptions = page.getByRole('button', { name: 'Profile options', exact: true });
  const profileMenu = page.locator('#profile-options');
  const deleteProfile = profileMenu.getByRole('button', { name: 'Delete Profile', exact: true });
  await profileOptions.click();
  await expect(profileMenu.getByRole('link')).toHaveCount(0);
  await expect(deleteProfile).toBeVisible();
  const confirmation = page.waitForEvent('dialog').then(async dialog => {
    const type = dialog.type();
    await dialog.dismiss();
    return type;
  });
  await deleteProfile.click();
  expect(await confirmation).toBe('confirm');
  await deleteProfile.press('Escape');
  await expect(profileMenu).toBeHidden();
  await expect(profileOptions).toBeFocused();

  const editRank = rankingsBoard.getByRole('button', { name: 'Edit rank for Patrick Mahomes', exact: true });
  const editor = rankingsBoard.getByRole('form', { name: 'Edit rank for Patrick Mahomes', exact: true });
  const boardRankField = editor.getByLabel('Rank for Patrick Mahomes');
  const saveEdit = editor.getByRole('button', { name: 'Save', exact: true });
  await editRank.click();
  await expect(boardRankField).toBeFocused();
  await boardRankField.fill('0');
  await saveEdit.click();
  await expect(editor.getByRole('alert')).toHaveText('Rank must be at least 1');
  await editor.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect(editRank).toBeFocused();

  await editRank.click();
  await expect(boardRankField).toHaveValue('6');
  await boardRankField.fill('8');
  const failRankSave = route => route.request().method() === 'POST'
    ? route.fulfill({ status: 500 })
    : route.continue();
  await page.route('**/api/rankings', failRankSave);
  await saveEdit.click();
  await expect(editor.getByRole('alert')).toHaveText('Could not save your ranking. Please try again.');
  await expect(boardRankField).toHaveValue('8');
  await expect(mahomesRow.getByRole('cell', { name: '6', exact: true })).toBeVisible();
  await expect(boardPlayers).toHaveText(['Patrick Mahomes', 'Christian McCaffrey']);

  await page.unroute('**/api/rankings', failRankSave);
  await saveEdit.click();
  await expect(rankingsBoard.getByRole('status')).toHaveText('Your rank for Patrick Mahomes is now 8.');
  await expect(editor).toHaveCount(0);
  await expect(editRank).toBeFocused();
  await expect(page).toHaveURL(boardUrl);
  await expect(boardPlayers).toHaveText(['Christian McCaffrey', 'Patrick Mahomes']);
  await expect(mahomesRow.getByText('Rank saved', { exact: true })).toBeInViewport();

  expect((await page.reload()).status()).toBe(200);
  await expect(boardPlayers).toHaveText(['Christian McCaffrey', 'Patrick Mahomes']);
  await expect(mahomesRow.getByRole('cell', { name: '8', exact: true })).toBeVisible();
  await expect(rankingsBoard.getByRole('columnheader', { name: 'Community average' })).toBeVisible();
  await rankedPlayer.click();
  await expect(rankField).toHaveValue('8');

  await page.route('**/api/reviews', route => route.fulfill({ status: 500 }));
  const review = page.getByLabel('Review (optional)');
  await review.fill('A review can be submitted independently.');
  await page.getByRole('button', { name: 'Post review' }).click();
  await expect(page.getByText('Could not post your review. Please try again.')).toBeVisible();
  await expect(page.getByText('Your saved rank is 8.', { exact: true })).toBeVisible();

  await page.unroute('**/api/reviews');
  await page.getByRole('button', { name: 'Post review' }).click();
  await expect(page.getByText('Review posted.', { exact: true })).toBeVisible();
  const communityReviews = page.getByRole('region', { name: 'Community Reviews' });
  await communityReviews.getByRole('button', { name: 'Show reviews', exact: true }).click();
  const postedReview = communityReviews.getByRole('listitem').filter({ has: page.getByText(account, { exact: true }) });
  await expect(postedReview).toContainText('A review can be submitted independently.');
  await expect(postedReview).toContainText('Rank #8');

  await page.goto('/');
  await expect(personalRankings.getByText('2 saved rankings', { exact: true })).toBeVisible();
  await expect(personalRankings.getByRole('link')).toHaveText(['Christian McCaffrey', 'Patrick Mahomes']);
  await expect(personalRankings.getByRole('listitem').filter({ hasText: 'Patrick Mahomes' })).toContainText('Rank 8');
  await expect(page.getByText(email, { exact: true })).toBeVisible();

  await personalRankings.getByRole('button', { name: 'Community Top 5', exact: true }).click();
  await expect(rankedPlayers).toHaveCount(5);
  await communityRankings.getByRole('button', { name: 'My Rankings', exact: true }).click();
  await expect(personalRankings.getByText('2 saved rankings', { exact: true })).toBeVisible();
  await shortcuts.getByRole('link', { name: 'My Rankings', exact: true }).click();
  await expect(rankedPlayer).toBeVisible();

  await page.goto('/players');
  for (const playerName of ['Patrick Mahomes', 'Josh Allen']) {
    const playerRow = page.getByRole('row', { name: new RegExp(playerName) });
    await playerRow.getByRole('button', { name: 'Add to Team' }).click();
    await expect(playerRow.getByRole('button', { name: 'Added', exact: true })).toBeVisible();
  }
  await openAccountNavigation(page);
  await nav.getByRole('link', { name: 'My Team', exact: true }).click();
  const myTeam = page.getByRole('region', { name: 'My Team' });
  await expect(myTeam.getByText('No starters selected')).toBeVisible();
  const bench = myTeam.getByRole('table', { name: 'Bench (2)' });
  const benchMahomes = bench.getByRole('row', { name: /Patrick Mahomes/ });
  await expect(benchMahomes.getByRole('link', { name: 'Patrick Mahomes', exact: true })).toHaveAttribute('href', '/players/1');
  await expect(benchMahomes.getByText('KC · QB', { exact: true })).toBeVisible();
  await expect(benchMahomes.getByTitle('Roster slot 1')).toHaveText('BN');
  await expect.poll(() => benchMahomes.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  const roundedRank = benchMahomes.getByText(/^Avg \d+\.\d{2}$/);
  const paddedRank = bench.getByRole('row', { name: /Josh Allen/ }).getByText('Avg 17.40', { exact: true });
  await expect(roundedRank).toBeVisible();
  await expect(paddedRank).toBeVisible();
  const rankBounds = await paddedRank.boundingBox();
  expect(rankBounds.x + rankBounds.width).toBeLessThanOrEqual(page.viewportSize().width);

  const rosterStatus = myTeam.getByRole('status');
  const startMahomes = bench.getByRole('button', { name: 'Start Patrick Mahomes', exact: true });
  const failMove = route => route.fulfill({ status: 500 });
  await page.route('**/api/roster/*', failMove);
  await startMahomes.focus();
  await startMahomes.press('Enter');
  await expect(myTeam.getByRole('alert')).toHaveText('Could not move Patrick Mahomes. Please try again.');
  await expect(bench.getByRole('rowheader')).toHaveText([/Patrick Mahomes/, /Josh Allen/]);
  await expect(startMahomes).toBeFocused();

  await page.unroute('**/api/roster/*', failMove);
  await startMahomes.press('Enter');
  await expect(rosterStatus).toHaveText('Patrick Mahomes moved to Starters.');
  await expect(rosterStatus).toBeFocused();
  const starters = myTeam.getByRole('table', { name: 'Starters (1)' });
  const remainingBench = myTeam.getByRole('table', { name: 'Bench (1)' });
  await expect(starters.getByRole('rowheader')).toHaveText(/Patrick Mahomes/);
  await expect(remainingBench.getByRole('rowheader')).toHaveText(/Josh Allen/);
  expect((await page.reload()).status()).toBe(200);
  await expect(starters.getByRole('rowheader')).toHaveText(/Patrick Mahomes/);
  await expect(starters.getByTitle('Roster slot 1')).toHaveText('QB');

  await home.click();
  await expect(rosterCounts).toHaveText(['2', '1', '1']);
  const rosterPreview = rosterSummary.getByRole('list', { name: 'Roster preview' });
  await expect(rosterPreview.getByRole('link')).toHaveText(['Patrick Mahomes', 'Josh Allen']);
  await shortcuts.getByRole('link', { name: 'My Team', exact: true }).click();
  await expect(starters.getByRole('rowheader')).toHaveText(/Patrick Mahomes/);

  await starters.getByRole('button', { name: 'Bench Patrick Mahomes', exact: true }).click();
  await expect(rosterStatus).toHaveText('Patrick Mahomes moved to Bench.');
  await expect(myTeam.getByText('No starters selected')).toBeVisible();
  await expect(bench.getByRole('rowheader')).toHaveText([/Patrick Mahomes/, /Josh Allen/]);
  expect((await page.reload()).status()).toBe(200);
  await expect(bench.getByRole('rowheader')).toHaveText([/Patrick Mahomes/, /Josh Allen/]);

  const removeMahomes = bench.getByRole('button', { name: 'Remove Patrick Mahomes', exact: true });
  await expect(removeMahomes).toBeVisible();
  const removeBounds = await removeMahomes.boundingBox();
  expect(removeBounds.x + removeBounds.width).toBeLessThanOrEqual(page.viewportSize().width);

  const failRemoval = route => route.fulfill({ status: 500 });
  await page.route('**/api/roster/*', failRemoval);
  await removeMahomes.focus();
  await removeMahomes.press('Enter');
  await expect(myTeam.getByRole('alert')).toHaveText('Could not remove Patrick Mahomes. Please try again.');
  await expect(bench.getByRole('row', { name: /Patrick Mahomes/ })).toBeVisible();
  await expect(removeMahomes).toBeFocused();

  await page.unroute('**/api/roster/*', failRemoval);
  await removeMahomes.press('Enter');
  await expect(rosterStatus).toHaveText('Patrick Mahomes removed from your team.');
  await expect(rosterStatus).toBeFocused();
  await expect(remainingBench.getByRole('rowheader')).toHaveText(/Josh Allen/);
  expect((await page.reload()).status()).toBe(200);
  await expect(remainingBench.getByRole('rowheader')).toHaveText(/Josh Allen/);
  await expect(myTeam.getByRole('rowheader', { name: /Patrick Mahomes/ })).toHaveCount(0);

  await page.goto('/players?q=mahomes');
  const mahomesCatalogRow = page.getByRole('row', { name: /Patrick Mahomes/ });
  const addMahomes = mahomesCatalogRow.getByRole('button', { name: 'Add to Team' });
  await addMahomes.click();
  await expect(mahomesCatalogRow.getByRole('button', { name: 'Added', exact: true })).toBeVisible();
  await page.goto(new URL(boardUrl).pathname);
  await expect(bench.getByRole('row', { name: /Patrick Mahomes/ }).getByTitle('Roster slot 3')).toHaveText('BN');
  await expect(bench.getByRole('row', { name: /Josh Allen/ }).getByTitle('Roster slot 2')).toHaveText('BN');

  await page.getByRole('button', { name: 'Reviews', exact: true }).click();
  const profileReviews = page.getByRole('region', { name: 'Your Reviews' });
  const reviewTeam = profileReviews.getByRole('combobox', { name: 'Filter by team' });
  const defense = profileReviews.getByRole('button', { name: 'DEF', exact: true });
  await reviewTeam.selectOption('Kansas City Chiefs');
  const defenseBounds = await defense.boundingBox();
  expect(defenseBounds.x + defenseBounds.width).toBeLessThanOrEqual(page.viewportSize().width);
  await defense.click();
  await expect(defense).toHaveAttribute('aria-pressed', 'true');
  await expect(reviewTeam).toHaveValue('Kansas City Chiefs');
  await expect(profileReviews.getByText('No reviews match these filters.')).toBeVisible();
  await defense.click();
  await expect(profileReviews.getByRole('heading', { name: 'Patrick Mahomes', exact: true })).toBeVisible();

  await openAccountNavigation(page);
  await logout.click();
  await expect(logout).toBeHidden();
  await expect(shortcuts).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Fantasy Football Research Hub' })).toBeVisible();
  await page.goto(boardUrl);
  await expect(page.getByText(account, { exact: true })).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toHaveCount(0);
  await expect(profileOptions).toHaveCount(0);
  await expect(rankingsBoard).toHaveCount(0);
  await page.goto('/players/1');
  await expect(page.getByText('Sample data', { exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save ranking' })).toHaveCount(0);

  await page.goto(boardUrl);
  await expect(bench.getByRole('rowheader')).toHaveText([/Josh Allen/, /Patrick Mahomes/]);
  await expect(myTeam.getByRole('button', { name: /^(Start|Bench|Remove) / })).toHaveCount(0);
});
