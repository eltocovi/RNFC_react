import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MainLogo } from './MainLogo';

describe('components/MainLogo', () => {
  it('C-12 renderiza el enlace y el texto del logotipo RNFC', () => {
    render(<MainLogo />);

    const enlace = screen.getByRole('link', { name: /rnfc/i });
    expect(enlace).toHaveAttribute('href', '#');
    expect(screen.getByText('RNFC')).toBeInTheDocument();
  });
});