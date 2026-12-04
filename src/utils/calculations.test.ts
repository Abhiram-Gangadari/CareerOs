import { describe, it, expect } from 'vitest';
import { INITIAL_STATE } from '../data/initialData';
import type { CareerOSState, CareerTrack, JobListing } from '../types/careeros';
import {
  calculateJobMatch,
  calculateReadinessScore,
  generateLinkedInBio,
  getActiveTrack,
  scoreTracksFromAssessment,
} from './calculations';
import {
  isSafeExternalUrl,
  safeJsonParse,
  sanitizeText,
  toSafeExternalUrl,
} from './security';

describe('calculations utilities', () => {
  it('getActiveTrack returns the selected track or falls back to the first track', () => {
    const finTrack = getActiveTrack({
      ...INITIAL_STATE,
      activeTrackId: 'financial-analyst',
    });
    expect(finTrack.id).toBe('financial-analyst');
    expect(finTrack.category).toBe('Non-Tech');

    const fallback = getActiveTrack({
      ...INITIAL_STATE,
      activeTrackId: 'non-existent-track-id',
    });
    expect(fallback.id).toBe(INITIAL_STATE.tracks[0].id);
  });

  it('calculateReadinessScore returns bounded values between 0 and 100', () => {
    const baseline = calculateReadinessScore(INITIAL_STATE);
    expect(baseline.overall).toBeGreaterThanOrEqual(0);
    expect(baseline.overall).toBeLessThanOrEqual(100);
    expect(baseline.skillScore).toBeGreaterThanOrEqual(0);
    expect(baseline.roadmapScore).toBeGreaterThanOrEqual(0);
    expect(baseline.projectScore).toBeGreaterThanOrEqual(0);
    expect(baseline.activeMilestoneTitle.length).toBeGreaterThan(0);

    const zeroState: CareerOSState = {
      ...INITIAL_STATE,
      learnedSkills: {},
      roadmapNodes: [],
      projects: [],
    };
    const zeroResult = calculateReadinessScore(zeroState);
    expect(zeroResult.overall).toBe(0);
    expect(zeroResult.skillScore).toBe(0);
    expect(zeroResult.roadmapScore).toBe(0);
    expect(zeroResult.projectScore).toBe(0);
    expect(zeroResult.activeMilestoneTitle).toBe('All Milestones Complete!');
  });

  it('calculateReadinessScore handles tracks with zero-weight or empty requiredSkills gracefully', () => {
    const emptyTrack: CareerTrack = {
      ...INITIAL_STATE.tracks[0],
      id: 'empty-track',
      requiredSkills: [{ name: 'Edge Skill', category: 'Core', targetLevel: 0, weight: 1 }],
    };
    const res = calculateReadinessScore({
      ...INITIAL_STATE,
      tracks: [emptyTrack],
      activeTrackId: 'empty-track',
    });
    expect(res.skillScore).toBe(100);
  });

  it('calculateJobMatch accurately splits matched/missing skills and unlocks strong candidates', () => {
    const job: JobListing = {
      id: 'job-test',
      title: 'Frontend Intern',
      company: 'Acme',
      location: 'Remote',
      type: 'Internship',
      level: 'Entry',
      stipendOrSalary: '$40/hr',
      trackIds: ['frontend-eng'],
      requiredSkills: ['TypeScript', 'React', 'UnknownSkillXYZ'],
      preferredSkills: ['Accessibility (a11y)'],
      minReadiness: 50,
      description: 'Test role',
      interviewQuestions: ['Q1'],
      applied: false,
    };

    const stateWithSkills: CareerOSState = {
      ...INITIAL_STATE,
      activeTrackId: 'frontend-eng',
      learnedSkills: {
        TypeScript: 80,
        React: 85,
        'Accessibility (a11y)': 75,
      },
    };

    const result = calculateJobMatch(job, stateWithSkills);
    expect(result.matchedRequired).toEqual(['TypeScript', 'React']);
    expect(result.missingRequired).toEqual(['UnknownSkillXYZ']);
    expect(result.matchedPreferred).toEqual(['Accessibility (a11y)']);
    expect(result.matchScore).toBeGreaterThanOrEqual(18);
    expect(result.matchScore).toBeLessThanOrEqual(99);
    expect(result.unlocked).toBe(true);
  });

  it('scoreTracksFromAssessment sorts descending and respects score bounds', () => {
    const scored = scoreTracksFromAssessment(
      {
        codingPreference: 'UI & Design',
        problemStyle: 'Visual Crafting',
        favoriteSubject: 'Human-Computer Interaction',
        goalTimeline: 'Summer Internship (3-6 mo)',
        completed: true,
      },
      INITIAL_STATE.tracks,
      INITIAL_STATE.learnedSkills
    );

    expect(scored[0].id).toBe('frontend-eng');
    for (let i = 1; i < scored.length; i += 1) {
      expect(scored[i - 1].matchScore).toBeGreaterThanOrEqual(scored[i].matchScore);
    }
    scored.forEach((t) => {
      expect(t.matchScore).toBeGreaterThanOrEqual(55);
      expect(t.matchScore).toBeLessThanOrEqual(98);
    });
  });

  it('generateLinkedInBio prioritizes custom bio and otherwise includes active track title', () => {
    const generated = generateLinkedInBio(INITIAL_STATE);
    const active = getActiveTrack(INITIAL_STATE);
    expect(generated).toContain(active.title);

    const custom = generateLinkedInBio({
      ...INITIAL_STATE,
      profile: {
        ...INITIAL_STATE.profile,
        customLinkedInBio: 'Custom Executive Summary',
      },
    });
    expect(custom).toBe('Custom Executive Summary');
  });
});

describe('security utilities', () => {
  it('sanitizeText strips angle brackets and control characters while keeping normal text', () => {
    expect(sanitizeText('<script>alert(1)</script>Hello\nWorld')).toBe('scriptalert(1)/scriptHello\nWorld');
    expect(sanitizeText('Clean title & skills (100%)\x00\x07')).toBe('Clean title & skills (100%)');
  });

  it('isSafeExternalUrl and toSafeExternalUrl block unsafe schemes', () => {
    expect(isSafeExternalUrl('https://github.com/user/repo')).toBe(true);
    expect(isSafeExternalUrl('http://localhost:5173')).toBe(true);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('data:text/html,<script>1</script>')).toBe(false);
    expect(isSafeExternalUrl('not-a-url')).toBe(false);
    expect(toSafeExternalUrl('javascript:void(0)')).toBe('#');
    expect(toSafeExternalUrl('  https://example.com/docs  ')).toBe('https://example.com/docs');
  });

  it('safeJsonParse recovers gracefully from corrupted JSON or validator failure', () => {
    const fallback = { ok: true };
    expect(safeJsonParse('{broken json', fallback)).toEqual(fallback);
    expect(safeJsonParse(null, fallback)).toEqual(fallback);
    const isOkObj = (val: unknown): val is { ok: boolean } =>
      typeof val === 'object' && val !== null && 'ok' in val;
    expect(safeJsonParse('{"bad":1}', fallback, isOkObj)).toEqual(fallback);
    expect(safeJsonParse('{"ok":false}', fallback, isOkObj)).toEqual({ ok: false });
  });
});
