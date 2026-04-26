import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import App, { REVEAL_DELAY_MS } from './App';

describe('App ritual UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test('uses a full-screen ritual surface with background wish input', () => {
    render(<App cameraSupported={true} webglSupported={false} />);

    expect(screen.getByLabelText('全屏圣杯仪式')).toBeInTheDocument();
    expect(screen.getByLabelText('在背景上写下愿望')).toHaveClass('wish-field');
    expect(screen.queryByLabelText('问愿纸卡')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始掷圣杯' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('在背景上写下愿望'), {
      target: { value: '愿我心中所求，落在明处' },
    });

    expect(screen.getByLabelText('当前愿望')).toHaveTextContent('愿我心中所求，落在明处');
    expect(screen.getByRole('button', { name: '开始掷圣杯' })).toBeEnabled();
    expect(screen.getByText('握拳蓄势，松开投掷')).toBeInTheDocument();
  });

  test('keeps the camera feed hidden while gesture status stays visible', () => {
    render(<App cameraSupported={true} webglSupported={false} />);

    fireEvent.change(screen.getByLabelText('在背景上写下愿望'), {
      target: { value: '愿今日有清明之心' },
    });

    expect(screen.queryByLabelText('手势识别摄像头预览')).not.toBeInTheDocument();
    expect(document.querySelector('.sensor-status video')).toBeNull();
    expect(document.querySelector('video.gesture-video-feed')).toHaveAttribute('aria-hidden', 'true');
  });

  test('shows manual throw when camera is unavailable', () => {
    render(<App cameraSupported={false} webglSupported={true} />);

    expect(screen.getByRole('button', { name: '开始掷圣杯' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('在背景上写下愿望'), {
      target: { value: '愿今日有清明之心' },
    });

    expect(screen.getByText('摄像头未就绪，可直接手动投掷。')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始掷圣杯' })).toBeEnabled();
  });

  test('keeps rolling before opening the interpretation page after the cast settles', () => {
    vi.useFakeTimers();
    render(<App cameraSupported={false} webglSupported={false} />);

    fireEvent.change(screen.getByLabelText('在背景上写下愿望'), {
      target: { value: '愿此问清楚' },
    });
    fireEvent.click(screen.getByRole('button', { name: '开始掷圣杯' }));

    act(() => {
      vi.advanceTimersByTime(1600);
    });

    expect(screen.queryByLabelText('结果解读页')).not.toBeInTheDocument();
    expect(screen.getAllByText('圣杯滚动中').length).toBeGreaterThan(0);

    act(() => {
      vi.advanceTimersByTime(REVEAL_DELAY_MS - 1600);
    });

    expect(screen.getByLabelText('结果解读页')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '结果解读' })).toBeInTheDocument();
    expect(screen.getByLabelText('结果中的愿望')).toHaveTextContent('愿此问清楚');
    expect(screen.getByRole('button', { name: '再次问愿' })).toBeInTheDocument();

    vi.useRealTimers();
  });

  test('shows simplified result surface when WebGL is unavailable', () => {
    render(<App cameraSupported={false} webglSupported={false} />);

    fireEvent.change(screen.getByLabelText('在背景上写下愿望'), {
      target: { value: '愿此问清楚' },
    });

    expect(screen.getByText('当前浏览器无法启用 3D 画面，将以简化方式显示结果。')).toBeInTheDocument();
  });
});
