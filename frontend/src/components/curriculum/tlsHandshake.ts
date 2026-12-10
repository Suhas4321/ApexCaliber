/**
 * Pure simulation logic for TlsHandshakeStepper (Networking Tier A, net-m5-tls).
 * Models TLS 1.3 handshake steps, key derivation states on client and server,
 * optional mutual TLS (client certificate), and 0-RTT session resumption.
 */

export type TlsConfig = {
  mtls?: boolean
  zero_rtt?: boolean
}

export type TlsOptions = {
  mtls: boolean
  zeroRtt: boolean
}

export type TlsDirection = 'client-to-server' | 'server-to-client' | 'both'

export type TlsStep = {
  id: string
  label: string
  direction: TlsDirection
  flight: string
  encrypted: boolean
  replayable: boolean
  summary: string
  clientKeys: string[]
  serverKeys: string[]
}

export type TlsHandshakeRun = {
  rttBeforeAppData: number
  steps: TlsStep[]
}

export function simulateTlsHandshake(opts: TlsOptions): TlsHandshakeRun {
  const { mtls, zeroRtt } = opts

  if (zeroRtt) {
    const steps: TlsStep[] = [
      {
        id: 'client-hello-early',
        label: 'ClientHello + 0-RTT data',
        direction: 'client-to-server',
        flight: 'ClientHello (PSK + key share) + Early Data',
        encrypted: true,
        replayable: true,
        summary: 'Client sends PSK ticket, fresh key share, and 0-RTT application data in flight 1 (can be replayed by an attacker).',
        clientKeys: ['Resumption PSK', 'Early traffic key (0-RTT)', 'Client DH key share'],
        serverKeys: ['PSK ticket key (can decrypt 0-RTT)'],
      },
      {
        id: 'server-flight-early',
        label: mtls ? 'ServerHello + Finished + CertReq' : 'ServerHello + Finished',
        direction: 'server-to-client',
        flight: mtls
          ? 'ServerHello (key share) + EncryptedExtensions + CertificateRequest + Finished'
          : 'ServerHello (key share) + EncryptedExtensions + Finished',
        encrypted: true,
        replayable: false,
        summary: mtls
          ? 'Server processes replayable 0-RTT data, replies with its key share, and requests a fresh client Certificate.'
          : 'Server processes replayable 0-RTT data and sends its fresh key share and Finished.',
        clientKeys: ['Early traffic key', 'Fresh DH shared secret'],
        serverKeys: ['Early key (accepted replayable data)', 'Fresh DH shared secret', 'Handshake traffic keys'],
      },
      {
        id: 'derive-fresh',
        label: 'Derive fresh app keys',
        direction: 'both',
        flight: 'HKDF derives forward-secret Application keys',
        encrypted: true,
        replayable: false,
        summary: 'Both sides combine the fresh Diffie-Hellman shares into forward-secret Application traffic keys.',
        clientKeys: ['Fresh Handshake keys', 'Fresh Application keys'],
        serverKeys: ['Fresh Handshake keys', 'Fresh Application keys'],
      },
      {
        id: 'client-finish-app',
        label: mtls ? 'Client Cert + Finished + App Data' : 'Client Finished + App Data',
        direction: 'client-to-server',
        flight: mtls
          ? 'Client Certificate + CertificateVerify + Finished + Application Data'
          : 'Finished + forward-secret Application Data',
        encrypted: true,
        replayable: false,
        summary: mtls
          ? 'Client proves its fresh identity with CertificateVerify and switches to forward-secret Application Data.'
          : 'Client confirms the handshake and sends normal forward-secret Application Data.',
        clientKeys: ['Fresh Application keys'],
        serverKeys: mtls ? ['Fresh Application keys', 'Verified client identity'] : ['Fresh Application keys'],
      },
    ]

    return { rttBeforeAppData: 0, steps }
  }

  const steps: TlsStep[] = [
    {
      id: 'client-hello',
      label: 'ClientHello',
      direction: 'client-to-server',
      flight: 'ClientHello (TLS 1.3 + Client key share + SNI)',
      encrypted: false,
      replayable: false,
      summary: 'Client offers TLS 1.3 suites and sends an ephemeral public key share in plaintext.',
      clientKeys: ['Client DH key share (private + public)'],
      serverKeys: ['Waiting for ClientHello'],
    },
    {
      id: 'server-hello',
      label: 'ServerHello',
      direction: 'server-to-client',
      flight: 'ServerHello (chosen suite + Server key share)',
      encrypted: false,
      replayable: false,
      summary: 'Server picks the cipher suite and sends its ephemeral key share so both sides share a Diffie-Hellman secret.',
      clientKeys: ['Client DH key share'],
      serverKeys: ['Server DH key share', 'DH shared secret'],
    },
    {
      id: 'derive-keys',
      label: 'Both derive keys',
      direction: 'both',
      flight: 'HKDF computes Handshake traffic keys',
      encrypted: true,
      replayable: false,
      summary: 'Client and server both derive symmetric Handshake keys from the shared secret without sending keys over the wire.',
      clientKeys: ['Handshake keys (encrypts server/client auth)'],
      serverKeys: ['Handshake keys (encrypts server/client auth)'],
    },
    {
      id: 'server-auth',
      label: mtls ? 'Server Cert + CertRequest + Finished' : 'Server Cert + Verify + Finished',
      direction: 'server-to-client',
      flight: mtls
        ? 'EncryptedExtensions + CertificateRequest + Certificate + CertificateVerify + Finished'
        : 'EncryptedExtensions + Certificate + CertificateVerify + Finished',
      encrypted: true,
      replayable: false,
      summary: mtls
        ? 'Server proves its identity under Handshake encryption and sends CertificateRequest asking for a client certificate.'
        : 'Server sends its Certificate chain, CertificateVerify signature and Finished MAC encrypted under Handshake keys.',
      clientKeys: ['Handshake keys', 'Application keys', 'Verified server identity'],
      serverKeys: mtls
        ? ['Handshake keys', 'Client identity pending']
        : ['Handshake keys', 'Application keys'],
    },
    {
      id: 'app-data',
      label: mtls ? 'Client Cert + Finished + App Data' : 'Client Finished + App Data',
      direction: 'both',
      flight: mtls
        ? 'Client Certificate + CertificateVerify + Finished -> Encrypted Application Data'
        : 'Client Finished -> Encrypted Application Data',
      encrypted: true,
      replayable: false,
      summary: mtls
        ? 'Client sends its Certificate, CertificateVerify and Finished, then both exchange encrypted Application Data.'
        : 'Client sends Finished and its first encrypted HTTP Application Data after 1 full round trip.',
      clientKeys: ['Application traffic keys'],
      serverKeys: mtls
        ? ['Application traffic keys', 'Verified client identity']
        : ['Application traffic keys'],
    },
  ]

  return { rttBeforeAppData: 1, steps }
}
