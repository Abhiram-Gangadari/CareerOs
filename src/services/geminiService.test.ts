import { describe, it, expect, vi, beforeEach } from 'vitest';
import { INITIAL_STATE } from '../data/initialData';
import type { CareerOSState } from '../types/careeros';

const generateContentMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
    };
  },
}));

import {
  askCareerAgent,
  evaluateMockInterviewAnswer,
  tailorSummaryWithGemini,
} from './geminiService';

const baseOfflineState: CareerOSState = {
  ...INITIAL_STATE,
  geminiApiKey: '',
};

describe('geminiService', () => {
  beforeEach(() => {
    generateContentMock.mockReset();
  });

  it('uses deterministic Demo AI fallback when no Gemini API key is configured', async () => {
    const res = await askCareerAgent(
      'Give me a roadmap for Financial Analyst and show skill gaps',
      baseOfflineState
    );
    expect(res.usedGemini).toBe(false);
    expect(res.text).toContain('Financial Analyst');
    expect(res.text).toContain('youtube.com/results');
    expect(res.actions.length).toBeGreaterThan(0);
  });

  it('supports custom/unlisted roles, comparisons, and hackathons in offline mode', async () => {
    const customRole = await askCareerAgent(
      'What does a Quant Researcher do?',
      baseOfflineState
    );
    expect(customRole.usedGemini).toBe(false);
    expect(customRole.text).toContain('Quant Researcher');
    expect(customRole.text).toContain('Explore on YouTube');

    const compare = await askCareerAgent(
      'Compare Product Manager vs Financial Analyst',
      baseOfflineState
    );
    expect(compare.usedGemini).toBe(false);
    expect(compare.text).toContain('Role Comparison');

    const opps = await askCareerAgent(
      'Show matching hackathons and competitions',
      baseOfflineState
    );
    expect(opps.usedGemini).toBe(false);
    expect(opps.actions.some((a) => a.type === 'NAVIGATE_MODULE')).toBe(true);
  });

  it('uses GoogleGenAI when an API key is provided and falls back cleanly on SDK error', async () => {
    const keyedState: CareerOSState = {
      ...INITIAL_STATE,
      geminiApiKey: 'test-key-123',
    };

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        reply: 'Live Gemini analysis complete.',
        actions: [
          {
            type: 'NAVIGATE_MODULE',
            label: 'Open Roadmap',
            payload: { moduleId: 'roadmap' },
          },
        ],
      }),
    });

    const liveRes = await askCareerAgent('What next?', keyedState);
    expect(liveRes.usedGemini).toBe(true);
    expect(liveRes.text).toBe('Live Gemini analysis complete.');
    expect(liveRes.actions[0].type).toBe('NAVIGATE_MODULE');

    generateContentMock.mockRejectedValueOnce(new Error('429 Quota exceeded'));
    const errorRes = await askCareerAgent('What should I build next?', keyedState);
    expect(errorRes.usedGemini).toBe(false);
    expect(errorRes.text).toContain('Demo AI fallback used');
    expect(errorRes.text).toContain('429 Quota exceeded');
  });

  it('evaluateMockInterviewAnswer scores offline answers and adapts to depth', async () => {
    const job = INITIAL_STATE.jobs[0];
    const shortRes = await evaluateMockInterviewAnswer(
      job,
      job.interviewQuestions[0],
      'I use React.',
      baseOfflineState
    );
    expect(shortRes.usedGemini).toBe(false);
    expect(shortRes.score).toBeGreaterThanOrEqual(48);
    expect(shortRes.feedback).toContain('brief');

    const detailedRes = await evaluateMockInterviewAnswer(
      job,
      job.interviewQuestions[0],
      'In my TypeScript and React design system project, I analyzed bundle size metrics and architecture tradeoffs with stakeholders to ship accessible UI components at high performance.',
      baseOfflineState
    );
    expect(detailedRes.score).toBeGreaterThan(shortRes.score);
  });

  it('tailorSummaryWithGemini generates a role-specific summary offline', async () => {
    const summaryRes = await tailorSummaryWithGemini(baseOfflineState);
    expect(summaryRes.usedGemini).toBe(false);
    expect(summaryRes.summary).toContain(INITIAL_STATE.profile.university);
    expect(summaryRes.summary).toContain('Frontend & Design Engineer');
    expect(summaryRes.summary.length).toBeGreaterThan(40);
  });
});
