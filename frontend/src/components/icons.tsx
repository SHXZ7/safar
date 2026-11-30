import React from 'react';
import { View, StyleSheet, Text } from 'react-native';

export function CompassLogoIcon({ size = 34 }: { size?: number }) {
  const needleSize = size * 0.46;
  return (
    <View style={[styles.compassCircle, { width: size, height: size, borderRadius: size / 2 }]}>
      {/* Outer subtle ring */}
      <View
        style={[
          styles.innerRing,
          {
            width: size * 0.82,
            height: size * 0.82,
            borderRadius: (size * 0.82) / 2,
          },
        ]}
      />
      {/* Needle Container (rotated 45deg) */}
      <View
        style={[
          styles.needleWrapper,
          {
            width: needleSize,
            height: needleSize,
          },
        ]}>
        <View style={styles.needleNorth} />
        <View style={styles.needleSouth} />
        <View style={styles.needleCenter} />
      </View>
    </View>
  );
}

export function ShieldCheckIcon({ size = 16, color = '#757B74' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.shieldContainer, { width: size, height: size * 1.15 }]}>
      <View style={[styles.shieldBody, { borderColor: color }]}>
        <Text style={[styles.shieldCheckText, { color, fontSize: size * 0.7 }]}>✓</Text>
      </View>
    </View>
  );
}

export function ArrowRightIcon({ size = 18, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <View style={styles.arrowContainer}>
      <Text style={[styles.arrowText, { color, fontSize: size }]}>→</Text>
    </View>
  );
}

export function BackArrowIcon({ size = 20, color = '#161917' }: { size?: number; color?: string }) {
  return (
    <View style={styles.arrowContainer}>
      <Text style={[styles.arrowText, { color, fontSize: size }]}>←</Text>
    </View>
  );
}

export function MailIcon({ size = 18, color = '#6B716A' }: { size?: number; color?: string }) {
  const stroke = 1.6;
  const height = Math.round(size * 0.76);
  // Each half of the flap runs from a top corner down to the middle of the envelope.
  const run = (size - stroke * 2) / 2;
  const drop = height * 0.46;
  const length = Math.hypot(run, drop);
  const angle = (Math.atan2(drop, run) * 180) / Math.PI;
  const flap = (centre: number, rotation: number) => ({
    position: 'absolute' as const,
    left: centre - length / 2,
    top: drop / 2 - stroke / 2,
    width: length,
    height: stroke,
    borderRadius: stroke,
    backgroundColor: color,
    transform: [{ rotate: `${rotation}deg` }],
  });
  return (
    <View style={{ width: size, height, borderRadius: 3.5, borderWidth: stroke, borderColor: color, overflow: 'hidden' }}>
      <View style={flap(run / 2, angle)} />
      <View style={flap(run * 1.5, -angle)} />
    </View>
  );
}

export function LockIcon({ size = 18, color = '#6B716A' }: { size?: number; color?: string }) {
  const shackleWidth = size * 0.55;
  const shackleHeight = size * 0.45;
  return (
    <View style={[styles.lockWrapper, { width: size, height: size }]}>
      <View
        style={[
          styles.lockShackle,
          {
            width: shackleWidth,
            height: shackleHeight,
            borderColor: color,
          },
        ]}
      />
      <View
        style={[
          styles.lockBody,
          {
            width: size * 0.85,
            height: size * 0.55,
            borderColor: color,
          },
        ]}>
        <View style={[styles.lockKeyhole, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function EyeIcon({ size = 18, color = '#6B716A', isVisible = false }: { size?: number; color?: string; isVisible?: boolean }) {
  return (
    <View style={[styles.eyeContainer, { width: size, height: size * 0.7 }]}>
      <View style={[styles.eyeShape, { borderColor: color }]}>
        <View style={[styles.eyePupil, { backgroundColor: color }]} />
      </View>
      {isVisible && <View style={[styles.eyeSlash, { backgroundColor: color }]} />}
    </View>
  );
}

export function PinDivider({ color = '#204F3B' }: { color?: string }) {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.dividerLine} />
      <View style={styles.pinWrapper}>
        <View style={[styles.pinIconHead, { borderColor: color }]}>
          <View style={[styles.pinIconCenter, { backgroundColor: color }]} />
        </View>
      </View>
      <View style={styles.dividerLine} />
    </View>
  );
}

export function MicIcon({ size = 22, color = '#1A4331' }: { size?: number; color?: string }) {
  const stroke = Math.max(1.9, Math.round(size * 0.095));
  const capsuleW = Math.round(size * 0.44);
  const capsuleH = Math.round(size * 0.64);
  const cradleW = Math.round(size * 0.82);
  const cradleH = Math.round(size * 0.48);
  const stemH = Math.round(size * 0.24);

  return (
    <View style={[styles.micWrapper, { width: size, height: size * 1.15 }]}>
      {/* Hollow Center Capsule Outline */}
      <View
        style={[
          styles.micCapsule,
          {
            width: capsuleW,
            height: capsuleH,
            backgroundColor: 'transparent',
            borderWidth: stroke,
            borderColor: color,
            borderRadius: capsuleW / 2,
            top: 0,
          },
        ]}
      />
      {/* U-Cradle Wire */}
      <View
        style={[
          styles.micArch,
          {
            width: cradleW,
            height: cradleH,
            borderColor: color,
            borderWidth: stroke,
            borderTopWidth: 0,
            borderBottomLeftRadius: cradleW / 2,
            borderBottomRightRadius: cradleW / 2,
            top: Math.round(size * 0.32),
          },
        ]}
      />
      {/* Centered Stem */}
      <View
        style={[
          styles.micStem,
          {
            width: stroke,
            height: stemH,
            backgroundColor: color,
            borderRadius: stroke / 2,
            top: Math.round(size * 0.32 + cradleH - 1),
          },
        ]}
      />
    </View>
  );
}

export function SparkleIcon({ size = 14, color = '#BFE754' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.sparkleWrap, { width: size, height: size }]}>
      <Text style={[styles.sparkleText, { color, fontSize: size * 0.95 }]}>✦</Text>
    </View>
  );
}

export function CalendarIcon({ size = 14, color = '#4B5563' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.iconBox, { width: size, height: size * 0.9, borderColor: color }]}>
      <View style={[styles.calendarTopLine, { backgroundColor: color }]} />
    </View>
  );
}

export function CloudIcon({ size = 14, color = '#4B5563' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.cloudWrapper, { width: size, height: size * 0.75 }]}>
      <View style={[styles.cloudMain, { backgroundColor: color }]} />
      <View style={[styles.cloudPuff, { backgroundColor: color }]} />
    </View>
  );
}

export function UserIcon({ size = 14, color = '#4B5563' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.userWrap, { width: size, height: size }]}>
      <View style={[styles.userHead, { width: size * 0.44, height: size * 0.44, borderColor: color }]} />
      <View style={[styles.userBody, { width: size * 0.85, height: size * 0.4, borderColor: color }]} />
    </View>
  );
}

export function HomeTabIcon({ size = 22, color = '#1A4331' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.homeWrap, { width: size, height: size }]}>
      <View style={[styles.roofTriangle, { borderBottomColor: color }]} />
      <View style={[styles.homeBase, { borderColor: color }]} />
    </View>
  );
}

export function TripsTabIcon({ size = 22, color = '#757B74' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.tripsWrap, { width: size, height: size, borderColor: color }]}>
      <Text style={[styles.tripsText, { color, fontSize: size * 0.65 }]}>🧭</Text>
    </View>
  );
}

export function AgentsTabIcon({ size = 22, color = '#757B74' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.agentsWrap, { width: size, height: size }]}>
      <View style={[styles.agentsHeadLeft, { borderColor: color }]} />
      <View style={[styles.agentsHeadRight, { borderColor: color }]} />
      <View style={[styles.agentsBodyLeft, { borderColor: color }]} />
      <View style={[styles.agentsBodyRight, { borderColor: color }]} />
    </View>
  );
}

export function GearIcon({ size = 20, color = '#161917' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.9, color, lineHeight: size }}>⚙</Text>
    </View>
  );
}

export function MapPinIcon({ size = 18, color = '#161917' }: { size?: number; color?: string }) {
  const headSize = Math.round(size * 0.72);
  const holeSize = Math.max(3, Math.round(headSize * 0.38));
  const stemSize = Math.round(size * 0.44);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Pin Point */}
      <View
        style={{
          width: stemSize,
          height: stemSize,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
          position: 'absolute',
          bottom: Math.round(size * 0.08),
          borderBottomRightRadius: 2,
        }}
      />
      {/* Pin Head */}
      <View
        style={{
          width: headSize,
          height: headSize,
          borderRadius: headSize / 2,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          position: 'absolute',
          top: 0,
        }}>
        {/* Inner Hole */}
        <View
          style={{
            width: holeSize,
            height: holeSize,
            borderRadius: holeSize / 2,
            backgroundColor: '#FFFFFF',
          }}
        />
      </View>
    </View>
  );
}

export function SendIcon({ size = 18, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color, fontSize: size * 0.95, fontWeight: '700', transform: [{ rotate: '-25deg' }, { translateY: -1 }] }}>
        ➤
      </Text>
    </View>
  );
}

export function PaperclipIcon({ size = 14, color = '#87A995' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color, fontSize: size * 1.1, lineHeight: size * 1.2 }}>📎</Text>
    </View>
  );
}

export function ChatBubbleIcon({ size = 16, color = '#15241C' }: { size?: number; color?: string }) {
  const w = size;
  const h = Math.round(size * 0.82);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: w,
          height: h,
          borderRadius: 6,
          borderWidth: 1.5,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <View style={{ width: w * 0.5, height: 1.5, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function TranslateIcon({ size = 16, color = '#161917' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.85, fontWeight: '700', color, lineHeight: size }}>文A</Text>
    </View>
  );
}

export function WalletIcon({ size = 18, color = '#161917' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.9, color, lineHeight: size }}>👛</Text>
    </View>
  );
}

export function CardPaymentIcon({ size = 18, color = '#161917' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.9, color, lineHeight: size }}>💳</Text>
    </View>
  );
}

export function BellAlertIcon({ size = 18, color = '#161917' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.9, color, lineHeight: size }}>🔔</Text>
    </View>
  );
}

export function LogOutIcon({ size = 18, color = '#161917' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.9, color, lineHeight: size }}>↪</Text>
    </View>
  );
}

export function VerifiedCheckmarkIcon({ size = 16 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#BFE754',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ color: '#0F2D1F', fontSize: size * 0.65, fontWeight: '900', lineHeight: size * 0.8 }}>
        ✓
      </Text>
    </View>
  );
}

export function ChevronRightIcon({ size = 16, color = '#9CA3AF' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size, color, fontWeight: '600', lineHeight: size }}>›</Text>
    </View>
  );
}

export function ChatTabIcon({ size = 20, color = '#757B74' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.85, color, lineHeight: size }}>💬</Text>
    </View>
  );
}

export function BusIcon({ size = 18, color = '#264A24' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.9, color, lineHeight: size }}>🚌</Text>
    </View>
  );
}

export function CarCabIcon({ size = 18, color = '#264A24' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.9, color, lineHeight: size }}>🚕</Text>
    </View>
  );
}

export function TrainIcon({ size = 18, color = '#264A24' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.9, color, lineHeight: size }}>🚆</Text>
    </View>
  );
}

export function ShareNetworkIcon({ size = 18, color = '#556358' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.95, color, lineHeight: size }}>☍</Text>
    </View>
  );
}

export function OfflineSlashIcon({ size = 18, color = '#556358' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.95, color, lineHeight: size }}>📶̸</Text>
    </View>
  );
}

export function SearchIcon({ size = 18, color = '#FFFFFF' }: { size?: number; color?: string }) {
  const stroke = Math.max(1.8, size * 0.11);
  const circleSize = size * 0.65;
  return (
    <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
      <View
        style={{
          width: circleSize,
          height: circleSize,
          borderRadius: circleSize / 2,
          borderWidth: stroke,
          borderColor: color,
          position: 'absolute',
          top: 0,
          left: 0,
        }}
      />
      <View
        style={{
          width: stroke,
          height: size * 0.45,
          backgroundColor: color,
          position: 'absolute',
          bottom: 1,
          right: 3,
          transform: [{ rotate: '-45deg' }],
          borderRadius: stroke / 2,
        }}
      />
    </View>
  );
}

export function StarIcon({ size = 14, color = '#15241C' }: { size?: number; color?: string }) {
  return (
    <Text style={{ fontSize: size, color, fontWeight: '700', lineHeight: size + 2 }}>★</Text>
  );
}

const styles = StyleSheet.create({
  compassCircle: {
    backgroundColor: '#12132A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerRing: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  needleWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '45deg' }],
  },
  needleNorth: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#4FB0F7',
  },
  needleSouth: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FFFFFF',
  },
  needleCenter: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#12132A',
  },
  shieldContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldBody: {
    width: '100%',
    height: '100%',
    borderWidth: 1.5,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldCheckText: {
    fontWeight: '800',
    marginTop: -2,
  },
  arrowContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    fontWeight: '600',
    lineHeight: 20,
  },
  lockWrapper: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  lockShackle: {
    borderWidth: 1.5,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomWidth: 0,
    marginBottom: -1,
  },
  lockBody: {
    borderWidth: 1.5,
    borderRadius: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockKeyhole: {
    width: 2.5,
    height: 3.5,
    borderRadius: 1,
  },
  eyeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  eyeShape: {
    width: '100%',
    height: '100%',
    borderWidth: 1.5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyePupil: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  eyeSlash: {
    position: 'absolute',
    width: '120%',
    height: 1.5,
    transform: [{ rotate: '-35deg' }],
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 14,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E4E1D8',
  },
  pinWrapper: {
    paddingHorizontal: 4,
  },
  pinIconHead: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinIconCenter: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  micWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  micCapsule: {
    position: 'absolute',
  },
  micArch: {
    position: 'absolute',
  },
  micStem: {
    position: 'absolute',
  },
  sparkleWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkleText: {
    fontWeight: '800',
    lineHeight: 14,
  },
  iconBox: {
    borderWidth: 1.4,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  calendarTopLine: {
    width: '100%',
    height: 2,
    marginTop: 2,
  },
  cloudWrapper: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  cloudMain: {
    width: '100%',
    height: '60%',
    borderRadius: 6,
  },
  cloudPuff: {
    position: 'absolute',
    width: '55%',
    height: '65%',
    borderRadius: 10,
    top: 0,
    left: '20%',
  },
  userWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  userHead: {
    borderRadius: 10,
    borderWidth: 1.4,
    marginBottom: 1,
  },
  userBody: {
    borderWidth: 1.4,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomWidth: 0,
  },
  homeWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  roofTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  homeBase: {
    width: 14,
    height: 9,
    borderWidth: 1.5,
    borderTopWidth: 0,
  },
  tripsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripsText: {
    lineHeight: 22,
  },
  agentsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  agentsHeadLeft: {
    position: 'absolute',
    left: 2,
    top: 2,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.2,
  },
  agentsHeadRight: {
    position: 'absolute',
    right: 3,
    top: 1,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.2,
  },
  agentsBodyLeft: {
    position: 'absolute',
    left: 1,
    bottom: 2,
    width: 10,
    height: 6,
    borderWidth: 1.2,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    borderBottomWidth: 0,
  },
  agentsBodyRight: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 12,
    height: 7,
    borderWidth: 1.2,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomWidth: 0,
  },
});
