import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

interface TabBarCollapseContextValue {
  collapsed: boolean;
  expand: () => void;
  collapse: () => void;
  toggle: () => void;
  onTabBarScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

const TabBarCollapseContext = createContext<TabBarCollapseContextValue>({
  collapsed: false,
  expand: () => {},
  collapse: () => {},
  toggle: () => {},
  onTabBarScroll: () => {},
});

const COLLAPSE_OFFSET_Y = 32;
const DIRECTION_THRESHOLD = 8;

export function TabBarCollapseProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const lastYRef = useRef(0);
  const collapsedRef = useRef(false);

  const expand = useCallback(() => {
    if (!collapsedRef.current) return;
    collapsedRef.current = false;
    setCollapsed(false);
  }, []);

  const collapse = useCallback(() => {
    if (collapsedRef.current) return;
    collapsedRef.current = true;
    setCollapsed(true);
  }, []);

  const toggle = useCallback(() => {
    const next = !collapsedRef.current;
    collapsedRef.current = next;
    setCollapsed(next);
  }, []);

  const onTabBarScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      const dy = y - lastYRef.current;
      lastYRef.current = y;

      if (y <= 14) {
        if (collapsedRef.current) {
          collapsedRef.current = false;
          setCollapsed(false);
        }
        return;
      }

      if (dy > DIRECTION_THRESHOLD && y > COLLAPSE_OFFSET_Y && !collapsedRef.current) {
        collapsedRef.current = true;
        setCollapsed(true);
      } else if (dy < -DIRECTION_THRESHOLD && collapsedRef.current) {
        collapsedRef.current = false;
        setCollapsed(false);
      }
    },
    []
  );

  return (
    <TabBarCollapseContext.Provider
      value={{ collapsed, expand, collapse, toggle, onTabBarScroll }}
    >
      {children}
    </TabBarCollapseContext.Provider>
  );
}

export function useTabBarCollapse() {
  return useContext(TabBarCollapseContext);
}
