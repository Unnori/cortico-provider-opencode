/**
 * WebUI wording for the endpoint page and validation errors, backed by the unified JSON locale
 * tables (`src/locales/{zh,en,zh-Hant}.json`) plus optional external user AI translation overrides.
 */
import type { Language } from 'cortico/core/language.ts';
import { formatMessage, opencodeI18n } from './locales/index.ts';

export interface OpenCodeText {
  title: string;
  description: string;
  protocol: string;
  protocolHint: string;
  billing: string;
  billingHint: string;
  authMode: string;
  authModeHint: string;
  goPlan: string;
  goPlanHint: string;
  attachments: string;
  attachmentsHint: string;
  keys: string;
  keysHint: string;
  badProtocol(allowed: string): string;
  badAccessMode(allowed: string): string;
  badBilling(allowed: string): string;
  badAuthMode(allowed: string): string;
  badOauthProfile: string;
  oauthNotConsole: string;
  oauthNotSignedIn: string;
  oauthCallbackRequired: string;
  badGoPlan(allowed: string): string;
  badAttachments(allowed: string): string;
  booleanRequired(key: string): string;
  plainHttp: string;
  connectionPanel: string;
  connectionPanelHint: string;
  allowancePanel: string;
  allowancePanelHint: string;
  modelSettingsPanel: string;
  modelSettingsPanelHint: string;
  notGo: string;
  byokAllowanceNote: string;
  notGateway: string;
  instanceRequired: string;
  unknownMethod(method: string): string;
  invalidMimeQuery: string;
  modelChanged: string;
  invalidGoMirror: string;
  invalidInputSetting: string;
  unsupportedInput: string;
  customPricesModelMismatch: string;
  noModelPicked: string;
  noKeyYet: string;
  notSaved: string;
  noSecretName: string;
  noSecretValue: string;
  tierOff: string;
  tierLow: string;
  tierMedium: string;
  tierHigh: string;
  modelRates(model: string, context: string | null, input: string | null, output: string | null): string;
}

export function opencodeText(language: Language): OpenCodeText {
  const d = opencodeI18n.resolve(language);
  return {
    title: d['config.title'],
    description: d['config.description'],
    protocol: d['config.protocol'],
    protocolHint: d['config.protocolHint'],
    billing: d['config.billing'],
    billingHint: d['config.billingHint'],
    authMode: d['config.authMode'],
    authModeHint: d['config.authModeHint'],
    goPlan: d['config.goPlan'],
    goPlanHint: d['config.goPlanHint'],
    attachments: d['config.attachments'],
    attachmentsHint: d['config.attachmentsHint'],
    keys: d['config.keys'],
    keysHint: d['config.keysHint'],
    badProtocol: (allowed) => formatMessage(d['error.badProtocol'], { allowed }),
    badAccessMode: (allowed) => formatMessage(d['error.badAccessMode'], { allowed }),
    badBilling: (allowed) => formatMessage(d['error.badBilling'], { allowed }),
    badAuthMode: (allowed) => formatMessage(d['error.badAuthMode'], { allowed }),
    badOauthProfile: d['error.badOauthProfile'],
    oauthNotConsole: d['error.oauthNotConsole'],
    oauthNotSignedIn: d['error.oauthNotSignedIn'],
    oauthCallbackRequired: d['error.oauthCallbackRequired'],
    badGoPlan: (allowed) => formatMessage(d['error.badGoPlan'], { allowed }),
    badAttachments: (allowed) => formatMessage(d['error.badAttachments'], { allowed }),
    booleanRequired: (key) => formatMessage(d['error.booleanRequired'], { key }),
    plainHttp: d['error.plainHttp'],
    connectionPanel: d['conn.panelTitle'],
    connectionPanelHint: d['conn.panelDesc'],
    allowancePanel: d['allowance.panelTitle'],
    allowancePanelHint: d['allowance.panelDesc'],
    modelSettingsPanel: d['model.panelTitle'],
    modelSettingsPanelHint: d['model.panelDesc'],
    notGo: d['allowance.notGo'],
    byokAllowanceNote: d['allowance.byokNote'],
    notGateway: d['allowance.notGateway'],
    instanceRequired: d['error.instanceRequired'],
    unknownMethod: (method) => formatMessage(d['error.unknownMethod'], { method }),
    invalidMimeQuery: d['error.invalidMimeQuery'],
    modelChanged: d['error.modelChanged'],
    invalidGoMirror: d['error.invalidGoMirror'],
    invalidInputSetting: d['error.invalidInputSetting'],
    unsupportedInput: d['error.unsupportedInput'],
    customPricesModelMismatch: d['error.customPricesModelMismatch'],
    noModelPicked: d['allowance.noModelPicked'],
    noKeyYet: d['allowance.noKeyYet'],
    notSaved: d['allowance.notSaved'],
    noSecretName: d['allowance.noSecretName'],
    noSecretValue: d['allowance.noSecretValue'],
    tierOff: d['tier.off'],
    tierLow: d['tier.low'],
    tierMedium: d['tier.medium'],
    tierHigh: d['tier.high'],
    modelRates: (model, context, input, output) => {
      const parts = [formatMessage(d['allowance.modelPrefix'], { model })];
      if (context) parts.push(formatMessage(d['allowance.modelContext'], { context }));
      if (input || output) {
        parts.push(formatMessage(d['allowance.modelRates'], { input: input ?? '?', output: output ?? '?' }));
      }
      return parts.join(' · ');
    },
  };
}
