import React from 'react';
import { View, StyleSheet } from 'react-native';

export function NavHomeIcon({ size = 22, color = '#757B74' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View style={[styles.homeRoof, { borderBottomColor: color }]} />
      <View style={[styles.homeBody, { borderColor: color }]}>
        <View style={[styles.homeDoor, { borderColor: color }]} />
      </View>
    </View>
  );
}

export function NavMapIcon({ size = 22, color = '#757B74' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View style={[styles.mapContainer, { borderColor: color }]}>
        <View style={[styles.mapFoldLine, { borderColor: color, left: '33%' }]} />
        <View style={[styles.mapFoldLine, { borderColor: color, left: '66%' }]} />
      </View>
    </View>
  );
}

export function NavAgentsIcon({ size = 22, color = '#757B74' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      {/* Primary Person */}
      <View style={[styles.agentHeadPrimary, { borderColor: color }]} />
      <View style={[styles.agentBodyPrimary, { borderColor: color }]} />
      {/* Secondary Person behind */}
      <View style={[styles.agentHeadSecondary, { borderColor: color }]} />
      <View style={[styles.agentBodySecondary, { borderColor: color }]} />
    </View>
  );
}

export function NavChatIcon({ size = 22, color = '#757B74' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View style={[styles.chatBubble, { borderColor: color }]}>
        <View style={[styles.chatTail, { borderTopColor: color }]} />
      </View>
    </View>
  );
}

export function NavProfileIcon({ size = 22, color = '#757B74' }: { size?: number; color?: string }) {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View style={[styles.profileHead, { borderColor: color }]} />
      <View style={[styles.profileShoulders, { borderColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  iconBox: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  homeRoof: {
    width: 0,
    height: 0,
    borderLeftWidth: 8.5,
    borderRightWidth: 8.5,
    borderBottomWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  homeBody: {
    width: 15,
    height: 10,
    borderWidth: 1.6,
    borderTopWidth: 0,
    borderBottomLeftRadius: 2.5,
    borderBottomRightRadius: 2.5,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  homeDoor: {
    width: 5,
    height: 5,
    borderWidth: 1.4,
    borderBottomWidth: 0,
    borderTopLeftRadius: 1.5,
    borderTopRightRadius: 1.5,
  },
  mapContainer: {
    width: 17,
    height: 15,
    borderWidth: 1.6,
    borderRadius: 2.5,
    position: 'relative',
  },
  mapFoldLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderLeftWidth: 1.4,
  },
  agentHeadPrimary: {
    position: 'absolute',
    top: 1,
    left: 2,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.5,
  },
  agentBodyPrimary: {
    position: 'absolute',
    bottom: 1,
    left: 0,
    width: 11,
    height: 7,
    borderWidth: 1.5,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    borderBottomWidth: 0,
  },
  agentHeadSecondary: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
    borderWidth: 1.4,
  },
  agentBodySecondary: {
    position: 'absolute',
    bottom: 2,
    right: 0,
    width: 10,
    height: 6,
    borderWidth: 1.4,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    borderBottomWidth: 0,
  },
  chatBubble: {
    width: 17,
    height: 14,
    borderWidth: 1.6,
    borderRadius: 7,
    position: 'relative',
  },
  chatTail: {
    position: 'absolute',
    bottom: -3.5,
    left: 2,
    width: 0,
    height: 0,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderTopWidth: 4,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  profileHead: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.6,
    marginBottom: 1,
  },
  profileShoulders: {
    width: 16,
    height: 7,
    borderWidth: 1.6,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomWidth: 0,
  },
});
