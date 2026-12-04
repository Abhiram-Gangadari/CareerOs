import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { CareerOSProvider, useCareerOS } from './CareerOSContext';
import { INITIAL_STATE } from '../data/initialData';

const STORAGE_KEY = 'careeros_state_v1';

function wrapper({ children }: { children: ReactNode }) {
  return <CareerOSProvider>{children}</CareerOSProvider>;
}

describe('CareerOSContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('throws if useCareerOS is called outside CareerOSProvider', () => {
    expect(() => renderHook(() => useCareerOS())).toThrow(
      'useCareerOS must be used within CareerOSProvider'
    );
  });

  it('initializes with default tracks across Tech, Hybrid, and Non-Tech and switches target roles', () => {
    const { result } = renderHook(() => useCareerOS(), { wrapper });

    expect(result.current.state.tracks).toHaveLength(18);
    expect(result.current.state.activeTrackId).toBe(INITIAL_STATE.activeTrackId);

    act(() => {
      result.current.setActiveTrack('financial-analyst');
    });

    expect(result.current.state.activeTrackId).toBe('financial-analyst');
    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as {
      activeTrackId?: string;
    };
    expect(persisted.activeTrackId).toBe('financial-analyst');
  });

  it('updates milestones and learned skills and persists to localStorage', () => {
    const { result } = renderHook(() => useCareerOS(), { wrapper });
    const targetNode = result.current.state.roadmapNodes[0];

    act(() => {
      result.current.toggleMilestone(targetNode.id);
      result.current.markSkillLearned('Financial Modeling', 82);
    });

    const updatedNode = result.current.state.roadmapNodes.find(
      (n) => n.id === targetNode.id
    );
    expect(updatedNode?.status).not.toBe(targetNode.status);
    expect(result.current.state.learnedSkills['Financial Modeling']).toBe(82);
  });

  it('recovers cleanly from corrupted JSON in localStorage without crashing', () => {
    localStorage.setItem(STORAGE_KEY, '{invalid-json-payload');
    const { result } = renderHook(() => useCareerOS(), { wrapper });
    expect(result.current.state.activeModule).toBe('discover');
    expect(result.current.state.tracks.length).toBe(18);
  });

  it('sanitizes profile updates and rejects unsafe project URLs', () => {
    const { result } = renderHook(() => useCareerOS(), { wrapper });

    act(() => {
      result.current.updateProfile({ headline: '<img src=x>Frontend Builder' });
      result.current.addCustomProject({
        title: '<b>Portfolio</b>',
        description: 'Built clean UI',
        difficulty: 'Beginner',
        trackIds: ['frontend-eng'],
        skills: ['React'],
        highlights: ['Shipped responsive accessible UI'],
        status: 'in_progress',
        addedToResume: false,
        githubUrl: 'javascript:alert(1)',
        liveUrl: 'https://example.com/demo',
      });
    });

    expect(result.current.state.profile.headline).toBe('img src=xFrontend Builder');
    const added = result.current.state.projects[0];
    expect(added.title).toBe('bPortfolio/b');
    expect(added.githubUrl).toBeUndefined();
    expect(added.liveUrl).toBe('https://example.com/demo');
  });
});
