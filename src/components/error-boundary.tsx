import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Button, Screen } from '@/components/ui';
import { useTheme } from '@/store/session';
type Props = { children: ReactNode }; type State = { error: Error | null };
class Boundary extends Component<Props & { colors: ReturnType<typeof useTheme>['colors'] }, State> { state: State = { error: null }; static getDerivedStateFromError(error: Error): State { return { error }; } componentDidCatch(_error: Error, _info: ErrorInfo) {} render() { if (!this.state.error) return this.props.children; return <Screen style={{ justifyContent: 'center', padding: 24 }}><Text style={{ color: this.props.colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 22, textAlign: 'center' }}>Safarnama needs a restart</Text><Text style={{ color: this.props.colors.muted, textAlign: 'center', marginVertical: 10 }}>We hit an unexpected screen error.</Text><Button onPress={() => this.setState({ error: null })}>Restart</Button></Screen>; } }
export function ErrorBoundary({ children }: Props) { const { colors } = useThemeSafe(); return <Boundary colors={colors}>{children}</Boundary>; }
function useThemeSafe() { try { return useTheme(); } catch { return { colors: { background: '#0B1220', surface: '#111A2E', border: '#1F2A44', text: '#F8FAFC', muted: '#94A3B8', primary: '#14B8A6', accent: '#F97316', paper: '#F4E9D8', paperAlt: '#FFFBF2', paperBorder: '#D9C7A8', ink: '#152238', inkMuted: '#5B6475', saffron: '#D98A1F', saffronSoft: '#F6DDB4', tealDeep: '#0B7F76', danger: '#B42318' } }; } }

