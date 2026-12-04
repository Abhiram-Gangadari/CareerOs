import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

describe('App integration & accessibility smoke tests', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network disabled in unit tests'))
    );
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
    vi.unstubAllGlobals();
  });

  it('renders CareerOS workspace shell with skip link and main landmark without console errors', () => {
    render(<App />);

    const skipLink = screen.getByRole('link', { name: /skip to main content/i });
    expect(skipLink).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(
      screen.getByText(/From career confusion to a unified path/i)
    ).toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('switches modules via sidebar navigation and supports dark/light theme toggle', () => {
    render(<App />);

    const roadmapButtons = screen.getAllByRole('button', { name: /Roadmap/i });
    fireEvent.click(roadmapButtons[0]);
    expect(
      screen.getByRole('heading', { name: /Frontend & Design Engineer Roadmap/i })
    ).toBeInTheDocument();

    const skillsButtons = screen.getAllByRole('button', { name: /Learn & Upskill/i });
    fireEvent.click(skillsButtons[0]);
    expect(
      screen.getByRole('heading', { name: /Competency Radar/i })
    ).toBeInTheDocument();

    const themeBtn = screen.getByRole('button', { name: /Toggle dark\/light mode/i });
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('toggles the AI Career Agent drawer cleanly via accessible controls', () => {
    render(<App />);

    expect(
      screen.getByRole('dialog', { name: /AI Career Agent/i })
    ).toBeInTheDocument();

    const closeBtns = screen.getAllByRole('button', { name: /Close AI Career Agent/i });
    fireEvent.click(closeBtns[0]);
    expect(
      screen.queryByRole('dialog', { name: /AI Career Agent/i })
    ).not.toBeInTheDocument();

    const openBtn = screen.getByRole('button', { name: /Open AI Career Agent/i });
    fireEvent.click(openBtn);
    expect(
      screen.getByRole('dialog', { name: /AI Career Agent/i })
    ).toBeInTheDocument();
  });
});
