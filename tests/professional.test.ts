import {
  cleanContactName,
  cleanProfessionalText,
  parseProfessionalSubtitle,
} from '../src/shared/professional';

describe('professional metadata', () => {
  it('keeps real roles while removing presence and device fragments', () => {
    expect(
      parseProfessionalSubtitle('Mobile Developer at Northstar · Active now · Mobile'),
    ).toEqual({ title: 'Mobile Developer', company: 'Northstar' });
    expect(cleanProfessionalText('Aktiv för 3 minuter sedan')).toBeUndefined();
    expect(cleanProfessionalText('Senast aktiv igår')).toBeUndefined();
    expect(cleanProfessionalText('Status is reachable Mobile • 21h ago')).toBeUndefined();
    expect(parseProfessionalSubtitle('Status is reachable Mobile • 21h ago')).toEqual({});
    expect(cleanContactName('Tommy Svensson Status is reachable Mobile • 19h ago')).toBe(
      'Tommy Svensson',
    );
    expect(cleanContactName('Patrik Engberg Status is offline Chrome • 2h ago')).toBe(
      'Patrik Engberg',
    );
    expect(cleanContactName('Anna Svensson Status är okänd')).toBe('Anna Svensson');
  });
});
