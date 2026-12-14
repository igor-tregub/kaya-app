import { render, screen } from '@testing-library/react';
import { GoalSign } from './GoalSign';
import styles from './GoalSign.module.css';

const goal = { name: 'Lego castle', cost: 30 };

it('glows only when the goal is reached', () => {
  const { rerender } = render(<GoalSign balance={29} goal={goal} />);
  expect(screen.getByTestId('goal-sign')).not.toHaveClass(styles.ready!);
  rerender(<GoalSign balance={30} goal={goal} />);
  expect(screen.getByTestId('goal-sign')).toHaveClass(styles.ready!);
  rerender(<GoalSign balance={30} goal={null} />);
  expect(screen.getByTestId('goal-sign')).not.toHaveClass(styles.ready!);
});
