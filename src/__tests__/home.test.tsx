import { render, screen } from '@testing-library/react-native';

import Home from '@/app/index';

test('shows the app name', async () => {
  await render(<Home />);
  expect(screen.getByText('Larpversity')).toBeTruthy();
});
