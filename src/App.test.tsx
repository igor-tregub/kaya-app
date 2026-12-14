import { render, screen } from '@testing-library/react';
import { App } from './App';

it('renders and sets the winter theme', () => {
  render(<App />);
  expect(document.documentElement.dataset.theme).toBe('winter');
  expect(screen.getByText('Kaya')).toBeInTheDocument();
});
