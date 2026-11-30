import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export function KeralaHeroCard() {
  return (
    <View style={styles.cardContainer}>
      {/* Lime Sun */}
      <View style={styles.sun} />

      {/* Dotted Route Curve & Markers */}
      <View style={styles.trailContainer}>
        {/* Start dot (terracotta / orange) */}
        <View style={styles.startDot} />

        {/* Trail dots */}
        <View style={[styles.trailDot, { left: 45, top: 22 }]} />
        <View style={[styles.trailDot, { left: 65, top: 16 }]} />
        <View style={[styles.trailDot, { left: 88, top: 13 }]} />
        <View style={[styles.trailDot, { left: 112, top: 12 }]} />
        <View style={[styles.trailDot, { left: 136, top: 14 }]} />

        {/* Pin marker */}
        <View style={styles.pinMarker}>
          <View style={styles.pinDot} />
        </View>

        {/* Right side trail dots & hollow ring */}
        <View style={[styles.trailDot, { left: 195, top: 22 }]} />
        <View style={[styles.trailDot, { left: 215, top: 28 }]} />
        <View style={styles.hollowRing} />
      </View>

      {/* Mid Hill Layer */}
      <View style={styles.midHill} />

      {/* Front Dark Forest Hill Layer */}
      <View style={styles.frontHill}>
        <View style={styles.textContent}>
          <Text style={styles.packTag}>KERALA PACK</Text>
          <Text style={styles.headline}>Local knowledge,{'\n'}wherever you go.</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    height: 200,
    width: '100%',
    borderRadius: 24,
    backgroundColor: '#D7E5CE',
    overflow: 'hidden',
    position: 'relative',
  },
  sun: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#BFE754',
    right: 32,
    top: 18,
  },
  trailContainer: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    height: 60,
    zIndex: 2,
  },
  startDot: {
    position: 'absolute',
    left: 28,
    top: 32,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E58A59',
  },
  trailDot: {
    position: 'absolute',
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
  },
  pinMarker: {
    position: 'absolute',
    left: 154,
    top: 10,
    width: 22,
    height: 26,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 3,
    transform: [{ rotate: '4deg' }],
  },
  pinDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#204F3B',
  },
  hollowRing: {
    position: 'absolute',
    left: 236,
    top: 32,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  midHill: {
    position: 'absolute',
    bottom: -15,
    left: -40,
    width: '125%',
    height: 140,
    borderRadius: 140,
    backgroundColor: '#528264',
    zIndex: 1,
  },
  frontHill: {
    position: 'absolute',
    bottom: -40,
    left: -20,
    width: '115%',
    height: 150,
    borderRadius: 120,
    backgroundColor: '#204F3B',
    zIndex: 3,
    justifyContent: 'flex-start',
    paddingTop: 36,
    paddingLeft: 36,
  },
  textContent: {
    maxWidth: 240,
  },
  packTag: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.82)',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  headline: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
});

