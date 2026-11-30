import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { REGION_PACKS, RegionPackItem } from '@/constants/region-packs';
import { RegionHeroCard } from './region-hero-card';

const HORIZONTAL_PADDING = 20;

export function HeroCarousel() {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // Card width matches the scroll container inner width
  const cardWidth = Math.max(280, windowWidth - HORIZONTAL_PADDING * 2);
  const cardHeight = Math.min(158, Math.max(132, Math.round(windowHeight * 0.18)));

  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList<RegionPackItem>>(null);
  const isInteracting = useRef(false);

  // Auto transition every 4.5 seconds when not being actively dragged
  useEffect(() => {
    const interval = setInterval(() => {
      if (isInteracting.current) return;
      const nextIndex = (activeIndex + 1) % REGION_PACKS.length;
      flatListRef.current?.scrollToIndex({
        index: nextIndex,
        animated: true,
      });
      setActiveIndex(nextIndex);
    }, 4500);

    return () => clearInterval(interval);
  }, [activeIndex]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / cardWidth);
    if (index >= 0 && index < REGION_PACKS.length && index !== activeIndex) {
      setActiveIndex(index);
    }
  };

  const onScrollBeginDrag = () => {
    isInteracting.current = true;
  };

  const onScrollEndDrag = () => {
    setTimeout(() => {
      isInteracting.current = false;
    }, 2000);
  };

  const getItemLayout = (_: any, index: number) => ({
    length: cardWidth,
    offset: cardWidth * index,
    index,
  });

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={REGION_PACKS}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth}
        snapToAlignment="center"
        decelerationRate="fast"
        getItemLayout={getItemLayout}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        onScrollBeginDrag={onScrollBeginDrag}
        onScrollEndDrag={onScrollEndDrag}
        renderItem={({ item }) => (
          <View style={{ width: cardWidth }}>
            <RegionHeroCard pack={item} cardWidth={cardWidth} cardHeight={cardHeight} />
          </View>
        )}
      />

      {/* Pagination Indicator Dots */}
      <View style={styles.paginationContainer}>
        {REGION_PACKS.map((pack, index) => {
          const isActive = index === activeIndex;
          return (
            <View
              key={pack.id}
              style={[
                styles.dot,
                isActive ? styles.dotActive : styles.dotInactive,
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  paginationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  dot: {
    height: 5,
    borderRadius: 2.5,
  },
  dotActive: {
    width: 20,
    backgroundColor: '#1A4331',
  },
  dotInactive: {
    width: 5,
    backgroundColor: '#D6D3CB',
  },
});

