import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';

const BASE_HEIGHTS = [
  6, 12, 18, 26, 32, 28, 22, 16, 24, 30, 26, 18, 14, 8, 12, 20, 16, 10, 6,
];

interface AudioWaveformProps {
  isListening?: boolean;
  color?: string;
}

export function AudioWaveform({
  isListening = true,
  color = '#E5F6CF',
}: AudioWaveformProps) {
  const [scaleFactors, setScaleFactors] = useState<number[]>(
    BASE_HEIGHTS.map(() => 1)
  );

  useEffect(() => {
    if (!isListening) return;

    const interval = setInterval(() => {
      setScaleFactors(
        BASE_HEIGHTS.map(() => 0.5 + Math.random() * 0.9)
      );
    }, 180);

    return () => clearInterval(interval);
  }, [isListening]);

  return (
    <View style={styles.container}>
      {BASE_HEIGHTS.map((baseH, index) => {
        const factor = isListening ? scaleFactors[index] || 1 : 0.4;
        const barHeight = Math.max(4, Math.round(baseH * factor));

        return (
          <View
            key={index}
            style={[
              styles.bar,
              {
                height: barHeight,
                backgroundColor: color,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    gap: 3.5,
  },
  bar: {
    width: 3.2,
    borderRadius: 2,
  },
});

