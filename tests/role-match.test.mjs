import assert from 'node:assert/strict';
import test from 'node:test';
import { matchRole, normalize, searchEntries } from '../assets/role-match.mjs';

const topicsFor = (description) => matchRole(description).map(({ id }) => id);

test('finds the experience behind multiple skills in a job description', () => {
  assert.deepEqual(
    topicsFor('We need a Marketing Designer with Shopify and on-page SEO experience.'),
    ['campaigns', 'commerce', 'content'],
  );
});

test('recognizes mixed case, punctuation and flexible phrase spacing', () => {
  const matches = matchRole('A UX/UI role with FIGMA and short‑form\nvideo editing.');
  assert.deepEqual(matches.map(({ id }) => id), ['ux', 'production']);
  assert.ok(matches[0].terms.includes('Figma'));
});

test('recognizes common plural names for project deliverables', () => {
  assert.deepEqual(
    topicsFor('We need a product designer to create landing pages, storefronts, and social ads.'),
    ['campaigns', 'commerce', 'ux'],
  );
});

test('recognizes video editing roles and plural deliverables', () => {
  assert.deepEqual(topicsFor('Video editor wanted for our content team.'), ['production']);
  assert.deepEqual(topicsFor('Produce short-form videos for launches.'), ['production']);
});

test('does not match fragments inside longer words', () => {
  assert.deepEqual(topicsFor('Repair paint sprayers and maintain a paid training program.'), []);
});

test('does not return evidence for empty or unrelated input', () => {
  assert.deepEqual(topicsFor('  \n  '), []);
  assert.deepEqual(topicsFor('Senior accountant responsible for payroll and tax filings.'), []);
});

test('recognizes SEO, answer engine and merchandising work', () => {
  assert.deepEqual(topicsFor('AEO specialist, Ahrefs and Google Search Console'), ['content']);
  assert.deepEqual(topicsFor('Keyword research for digital merchandising'), ['commerce', 'content']);
});

test('portfolio title and campaign roles have matching evidence',()=>{
  for (const label of ['Content & Digital Marketing','digital marketing specialist','digital marketer']) {
    assert.deepEqual(topicsFor(label), ['campaigns','content']);
  }
  assert.deepEqual(topicsFor('Content Marketer'), ['content']);
  assert.deepEqual(topicsFor('Email Marketing'), ['campaigns']);
  assert.deepEqual(topicsFor('creative production'), ['campaigns','production']);
});
test('the finder and matcher agree on wording',()=>{
  assert.equal(normalize('e-commerce'),normalize('Ecommerce'));
  assert.equal(normalize('Résumé'),normalize('CV'));
  assert.deepEqual(topicsFor('E commerce'),topicsFor('ECOMMERCE'));
  const entries=['Resume','SEO & content','E-commerce','AURA'].map(str=>({title:normalize(str),haystack:normalize(str)}));
  assert.equal(searchEntries(entries,'SEO specialist')[0].title,'seo content');
  assert.equal(searchEntries(entries,'cv')[0].title,'resume');
  assert.deepEqual(searchEntries(entries,'Ecommerce'),searchEntries(entries,'e-commerce'));
  assert.deepEqual(searchEntries(entries,'pilot licensing'),[]);
});
