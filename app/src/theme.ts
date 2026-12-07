// Colors sampled from the Workiz mobile app.
export const colors = {
  header: '#3B4A52', // dark slate app bar
  yellow: '#FFD300', // brand yellow: titles on the app bar, floating button
  green: '#3DCC79', // active tab, approved
  blue: '#5A9BE6', // links, selected chips
  orange: '#F5A524', // pending
  red: '#F0625A', // declined, errors
  purple: '#C76AE0',
  bg: '#F1F4F5', // screen background
  card: '#FFFFFF',
  text: '#3B4A52',
  muted: '#7A8A93',
  border: '#DDE3E6',
  barIdle: '#CBD5DA',
};

export const fonts = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
};

export const card = {
  backgroundColor: colors.card,
  borderRadius: 12,
  padding: 16,
  // Soft shadow like the Workiz cards.
  shadowColor: '#000',
  shadowOpacity: 0.06,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
} as const;
