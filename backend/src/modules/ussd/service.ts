import type { UssdRequest, UssdResponse } from '@safe-path/shared';

/**
 * SIMULATED USSD menu engine — no live telecom integration.
 */
export function handleSimulatedUssd(input: UssdRequest): UssdResponse {
  const step = input.text.trim();

  if (step === '') {
    return {
      simulated: true,
      directive: 'CON',
      message:
        'SIMULATED USSD MENU (SYNTHETIC)\n1. Immediate info\n2. Synthetic directory\n3. Exit',
      contentIds: ['rightnow-placeholder-01'],
    };
  }

  if (step === '1') {
    return {
      simulated: true,
      directive: 'END',
      message: 'SIMULATED USSD (SYNTHETIC): Immediate safety placeholder card. Not monitored.',
      contentIds: ['rightnow-placeholder-01'],
    };
  }

  if (step === '2') {
    return {
      simulated: true,
      directive: 'END',
      message: 'SIMULATED USSD (SYNTHETIC): Synthetic directory placeholder.',
      contentIds: ['care-placeholder-01'],
    };
  }

  return {
    simulated: true,
    directive: 'END',
    message: 'SIMULATED USSD (SYNTHETIC): Session closed.',
    contentIds: [],
  };
}
