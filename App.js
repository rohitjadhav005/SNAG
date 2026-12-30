import React, { useMemo, useState } from 'react';
import {
  Animated, AccessibilityInfo, ActivityIndicator, Easing, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StatusBar, StyleSheet, Switch, Text, TextInput, View, useColorScheme, useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import * as Haptics from 'expo-haptics';
import { SmoochSans_600SemiBold } from '@expo-google-fonts/smooch-sans/600SemiBold';
import { SmoochSans_700Bold } from '@expo-google-fonts/smooch-sans/700Bold';
import { SmoochSans_800ExtraBold } from '@expo-google-fonts/smooch-sans/800ExtraBold';
import { SmoochSans_900Black } from '@expo-google-fonts/smooch-sans/900Black';
import { snagLockupPaths } from './assets/brand/snag-paths';

const USE_NATIVE = Platform.OS !== 'web';
if (USE_NATIVE) SplashScreen.preventAutoHideAsync().catch(() => {});
function haptic(kind = 'tap') {
  if (!USE_NATIVE) return;
  try {
    if (kind === 'heavy') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    else if (kind === 'select') Haptics.selectionAsync().catch(() => {});
    else if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else if (kind === 'error') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } catch {}
}
const easeOut = Easing.out(Easing.cubic);
const easeOutBack = Easing.bezier(0.22, 1.35, 0.36, 1);

function Reveal({children,delay=0,y=14,duration=360,style}){
  const anim=React.useRef(new Animated.Value(0)).current;
  React.useEffect(()=>{
    const task=Animated.timing(anim,{toValue:1,duration,delay,easing:easeOut,useNativeDriver:USE_NATIVE});
    task.start();
    return ()=>task.stop();
  },[anim,delay,duration]);
  return <Animated.View style={[style,{opacity:anim,transform:[{translateY:anim.interpolate({inputRange:[0,1],outputRange:[y,0]})}]}]}>{children}</Animated.View>;
}

const DOCK_ORDER = { home: 0, history: 1, quick: 2, insights: 3, library: 4 };
const easePro = Easing.bezier(0.2, 0, 0, 1);
const easeFade = Easing.bezier(0.25, 0.1, 0.25, 1);

const TransitionContext = React.createContext({ anim: null, kind: 'fade' });

function pickTransition(from, to) {
  if (!from || from === to) return 'fade';
  if (to === 'quick') return 'sheetUp';
  if (to === 'detail') return 'pushRight';
  if (from === 'detail') return 'popLeft';
  if (to === 'profile') return 'dropIn';
  if (to === 'admin') return 'cleanFocus';
  if (to === 'onboarding-profile' || to === 'onboarding-notifications') return 'stepForward';
  if (to === 'auth') return 'authSettle';
  if (from === 'quick') return 'sheetDown';
  if (from === 'profile') return 'dropOut';
  if (to === 'insights') return 'liftFade';
  if (to === 'library') return 'librarySlide';
  if (to in DOCK_ORDER && from in DOCK_ORDER) {
    return DOCK_ORDER[to] > DOCK_ORDER[from] ? 'tabNext' : 'tabPrev';
  }
  return 'fade';
}

function transitionConfig(kind) {
  switch (kind) {
    case 'sheetUp': return { duration: 250, easing: easePro };
    case 'sheetDown': return { duration: 200, easing: easePro };
    case 'pushRight':
    case 'popLeft': return { duration: 230, easing: easePro };
    case 'dropIn':
    case 'dropOut': return { duration: 220, easing: easePro };
    case 'cleanFocus': return { duration: 220, easing: easeFade };
    case 'liftFade': return { duration: 240, easing: easePro };
    case 'librarySlide': return { duration: 240, easing: easePro };
    case 'stepForward': return { duration: 240, easing: easePro };
    case 'authSettle': return { duration: 240, easing: easeFade };
    case 'tabNext':
    case 'tabPrev': return { duration: 230, easing: easePro };
    default: return { duration: 200, easing: easeFade };
  }
}

function motionStyle(kind, anim, scope) {
  if (!anim) return null;
  const clamp = { extrapolate: 'clamp' };
  const fade = anim.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, 0.88, 1], ...clamp });
  const isHeader = scope === 'header';
  const k = isHeader ? 0.5 : 1;
  switch (kind) {
    case 'sheetUp':
      return { opacity: fade, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [22 * k, 0] }) }] };
    case 'sheetDown':
      return { opacity: fade, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-10 * k, 0] }) }] };
    case 'pushRight':
      return { opacity: fade, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [26 * k, 0] }) }] };
    case 'popLeft':
      return { opacity: fade, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [-22 * k, 0] }) }] };
    case 'dropIn':
      return { opacity: fade, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-14 * k, 0] }) }] };
    case 'dropOut':
      return { opacity: fade, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [10 * k, 0] }) }] };
    case 'liftFade':
      return { opacity: fade, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16 * k, 0] }) }] };
    case 'librarySlide':
      return { opacity: fade, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [16 * k, 0] }) }] };
    case 'cleanFocus':
      return { opacity: fade, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [10 * k, 0] }) }] };
    case 'stepForward':
      return { opacity: fade, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [22 * k, 0] }) }] };
    case 'tabNext':
      return { opacity: fade, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [18 * k, 0] }) }] };
    case 'tabPrev':
      return { opacity: fade, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [-18 * k, 0] }) }] };
    case 'authSettle':
      return { opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0, 1], ...clamp }), transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [10 * k, 0] }) }] };
    default:
      return { opacity: fade, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [6 * k, 0] }) }] };
  }
}

function PageBody({pad,children}){
  const {anim,kind}=React.useContext(TransitionContext);
  return <Animated.View style={[s.pageBody,{paddingHorizontal:pad},motionStyle(kind,anim,'body')]}>{children}</Animated.View>;
}

function ScreenTransition({screenKey,children,style}){
  const anim=React.useRef(new Animated.Value(1)).current;
  const prevScreen=React.useRef(null);
  const [kind,setKind]=useState('fade');
  const reducedRef=React.useRef(false);

  React.useEffect(()=>{
    let active=true;
    if(USE_NATIVE){
      AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(active)reducedRef.current=Boolean(v);}).catch(()=>{});
    }else if(typeof window!=='undefined'&&window.matchMedia){
      reducedRef.current=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return ()=>{active=false;};
  },[]);

  React.useLayoutEffect(()=>{
    const from=prevScreen.current;
    prevScreen.current=screenKey;
    const nextKind=pickTransition(from,screenKey);
    setKind(nextKind);
    if(reducedRef.current||!from){
      anim.setValue(1);
      return;
    }
    const {duration,easing}=transitionConfig(nextKind);
    anim.setValue(0);
    const task=Animated.timing(anim,{toValue:1,duration,easing,useNativeDriver:USE_NATIVE});
    task.start();
    return ()=>task.stop();
  },[anim,screenKey]);

  const ctx=React.useMemo(()=>({anim,kind}),[anim,kind]);
  return <TransitionContext.Provider value={ctx}>
    <View style={[style,{width:'100%',flexGrow:1}]}>{children}</View>
  </TransitionContext.Provider>;
}

const WEB_POINTER = Platform.OS === 'web' ? { cursor: 'pointer' } : null;

function TapScale({children,onPress,disabled=false,scaleTo=0.95,hoverScale=1.04,hoverLift=-1.5,style,activeBounce=false,watch,hapticKind='tap',...props}){
  const scale=React.useRef(new Animated.Value(1)).current;
  const lift=React.useRef(new Animated.Value(0)).current;
  const didMount=React.useRef(false);
  const flat=StyleSheet.flatten(style)||{};
  const outerLayout={
    ...(flat.flex!==undefined?{flex:flat.flex}:null),
    ...(flat.alignSelf!==undefined?{alignSelf:flat.alignSelf}:null),
    ...(flat.marginTop!==undefined?{marginTop:flat.marginTop}:null),
    ...(disabled?null:WEB_POINTER),
  };
  const innerStyle=flat.marginTop!==undefined?[style,{marginTop:0}]:style;
  React.useEffect(()=>{
    if(!didMount.current){didMount.current=true;return;}
    if(!activeBounce)return;
    Animated.sequence([
      Animated.spring(scale,{toValue:1.09,speed:42,bounciness:12,useNativeDriver:USE_NATIVE}),
      Animated.spring(scale,{toValue:1,speed:32,bounciness:9,useNativeDriver:USE_NATIVE}),
    ]).start();
  },[watch,activeBounce,scale]);
  const hoverIn=()=>{if(disabled)return;Animated.parallel([
    Animated.spring(scale,{toValue:hoverScale,speed:38,bounciness:10,useNativeDriver:USE_NATIVE}),
    Animated.spring(lift,{toValue:hoverLift,speed:38,bounciness:8,useNativeDriver:USE_NATIVE}),
  ]).start();};
  const hoverOut=()=>{Animated.parallel([
    Animated.spring(scale,{toValue:1,speed:32,bounciness:9,useNativeDriver:USE_NATIVE}),
    Animated.spring(lift,{toValue:0,speed:32,bounciness:8,useNativeDriver:USE_NATIVE}),
  ]).start();};
  const pressIn=()=>{if(disabled)return;Animated.parallel([
    Animated.spring(scale,{toValue:scaleTo,speed:45,bounciness:4,useNativeDriver:USE_NATIVE}),
    Animated.spring(lift,{toValue:0.5,speed:45,bounciness:4,useNativeDriver:USE_NATIVE}),
  ]).start();};
  const pressOut=()=>{Animated.parallel([
    Animated.spring(scale,{toValue:1,speed:28,bounciness:10,useNativeDriver:USE_NATIVE}),
    Animated.spring(lift,{toValue:0,speed:28,bounciness:8,useNativeDriver:USE_NATIVE}),
  ]).start();};
  const handlePress=(e)=>{if(disabled)return;if(onPress){haptic(hapticKind);onPress(e);}};
  return <Pressable {...props} disabled={disabled} onPress={handlePress} onHoverIn={hoverIn} onHoverOut={hoverOut} onPressIn={pressIn} onPressOut={pressOut} style={outerLayout}>
    <Animated.View style={[innerStyle,{transform:[{translateY:lift},{scale}]}]}>{children}</Animated.View>
  </Pressable>;
}

function NumberPop({value,style}){
  const scale=React.useRef(new Animated.Value(1)).current;
  const prev=React.useRef(value);
  React.useEffect(()=>{
    if(prev.current===value)return;
    prev.current=value;
    scale.setValue(1.22);
    Animated.spring(scale,{toValue:1,speed:28,bounciness:12,useNativeDriver:USE_NATIVE}).start();
  },[value,scale]);
  return <Animated.View style={{transform:[{scale}]}}><Txt style={style}>{value}</Txt></Animated.View>;
}

function ErrorBanner({error,t}){
  const shake=React.useRef(new Animated.Value(0)).current;
  const fade=React.useRef(new Animated.Value(0)).current;
  React.useEffect(()=>{
    if(!error)return;
    shake.setValue(0);fade.setValue(0);
    Animated.parallel([
      Animated.timing(fade,{toValue:1,duration:220,easing:easeOut,useNativeDriver:USE_NATIVE}),
      Animated.sequence([
        Animated.timing(shake,{toValue:-8,duration:55,useNativeDriver:USE_NATIVE}),
        Animated.timing(shake,{toValue:8,duration:65,useNativeDriver:USE_NATIVE}),
        Animated.timing(shake,{toValue:-5,duration:55,useNativeDriver:USE_NATIVE}),
        Animated.timing(shake,{toValue:5,duration:55,useNativeDriver:USE_NATIVE}),
        Animated.timing(shake,{toValue:0,duration:45,useNativeDriver:USE_NATIVE}),
      ]),
    ]).start();
  },[error,shake,fade]);
  if(!error)return null;
  return <Animated.View style={[s.tError,{backgroundColor:t.coralBg,borderColor:t.coral,opacity:fade,transform:[{translateX:shake}]}]}>
    <Txt style={[s.tErrorMark,{backgroundColor:t.coral,color:t.coralText}]}>!</Txt>
    <Txt style={[s.tErrorText,{color:t.coralBgText}]}>{error}</Txt>
  </Animated.View>;
}

function AnimatedToast({message,bottom,t}){
  const anim=React.useRef(new Animated.Value(0)).current;
  const [shown,setShown]=useState(message);
  const shownRef=React.useRef(message);
  React.useEffect(()=>{
    if(message){
      shownRef.current=message;
      setShown(message);
      anim.setValue(0);
      Animated.spring(anim,{toValue:1,speed:22,bounciness:9,useNativeDriver:USE_NATIVE}).start();
    }else if(shownRef.current){
      Animated.timing(anim,{toValue:0,duration:200,easing:Easing.in(Easing.cubic),useNativeDriver:USE_NATIVE}).start(({finished})=>{if(finished){shownRef.current='';setShown('');}});
    }
  },[message,anim]);
  if(!shown)return null;
  return <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" accessibilityRole="alert" style={[s.toast,{bottom,backgroundColor:t.toastBg,borderColor:t.toastBorder,opacity:anim,transform:[{translateY:anim.interpolate({inputRange:[0,1],outputRange:[20,0]})},{scale:anim.interpolate({inputRange:[0,1],outputRange:[0.92,1]})}]}]}>
    <Txt style={[s.toastText,{color:t.toastText}]}>{shown}</Txt>
  </Animated.View>;
}

function AnimatedBar({percent,color,borderColor,delay=0}){
  const grow=React.useRef(new Animated.Value(0)).current;
  const hover=React.useRef(new Animated.Value(1)).current;
  React.useEffect(()=>{
    grow.setValue(0);
    const task=Animated.timing(grow,{toValue:1,duration:520,delay,easing:easeOutBack,useNativeDriver:false});
    task.start();
    return ()=>task.stop();
  },[percent,delay,grow]);
  const height=grow.interpolate({inputRange:[0,1],outputRange:['4%',`${percent}%`]});
  return <Pressable
    onHoverIn={()=>Animated.spring(hover,{toValue:1.08,speed:36,bounciness:10,useNativeDriver:false}).start()}
    onHoverOut={()=>Animated.spring(hover,{toValue:1,speed:30,bounciness:8,useNativeDriver:false}).start()}
    style={[WEB_POINTER,{flex:1,height:'100%',justifyContent:'flex-end'}]}>
    <Animated.View style={[s.bar,{flex:0,width:'100%',height,backgroundColor:color,borderColor,transform:[{scaleX:hover}]}]}/>
  </Pressable>;
}

function OtpDigitBox({ch,active,t}){
  const pop=React.useRef(new Animated.Value(1)).current;
  const pulse=React.useRef(new Animated.Value(1)).current;
  const prevCh=React.useRef(ch);
  React.useEffect(()=>{
    if(ch&&ch!==prevCh.current){
      pop.setValue(0.72);
      Animated.spring(pop,{toValue:1,speed:36,bounciness:14,useNativeDriver:USE_NATIVE}).start();
    }
    prevCh.current=ch;
  },[ch,pop]);
  React.useEffect(()=>{
    if(!active){pulse.setValue(1);return;}
    const loop=Animated.loop(Animated.sequence([
      Animated.timing(pulse,{toValue:0.45,duration:520,easing:Easing.inOut(Easing.ease),useNativeDriver:USE_NATIVE}),
      Animated.timing(pulse,{toValue:1,duration:520,easing:Easing.inOut(Easing.ease),useNativeDriver:USE_NATIVE}),
    ]));
    loop.start();
    return ()=>loop.stop();
  },[active,pulse]);
  return <Animated.View style={[s.otpBox,{backgroundColor:ch?t.card:t.inputBg,borderColor:active?t.inputFocus:ch?(t.isDark?t.mint:C.ink):t.inputBorder,transform:[{scale:pop}]}]}>
    {ch?<Txt style={[s.otpDigit,{color:t.ink}]}>{ch}</Txt>:active?<Animated.View style={{width:2.5,height:24,borderRadius:2,backgroundColor:t.coral,opacity:pulse}}/>:null}
  </Animated.View>;
}

function SpinDot({color,size=12}){
  const rot=React.useRef(new Animated.Value(0)).current;
  React.useEffect(()=>{
    const loop=Animated.loop(Animated.timing(rot,{toValue:1,duration:750,easing:Easing.linear,useNativeDriver:USE_NATIVE}));
    loop.start();
    return ()=>loop.stop();
  },[rot]);
  return <Animated.View style={{width:size,height:size,borderRadius:size/2,borderWidth:2.2,borderColor:color,borderTopColor:'transparent',transform:[{rotate:rot.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']})}]}}/>;
}

function PressableHard({children,onPress,disabled=false,style,shadowStyle,innerStyle,depth=2,hoverDepth=1.75,accessibilityRole='button',accessibilityLabel,hapticKind='heavy'}){
  const press=React.useRef(new Animated.Value(0)).current;
  const hovering=React.useRef(false);
  const hoverIn=()=>{if(disabled)return;hovering.current=true;Animated.spring(press,{toValue:-1,speed:34,bounciness:9,useNativeDriver:USE_NATIVE}).start();};
  const hoverOut=()=>{hovering.current=false;Animated.spring(press,{toValue:0,speed:30,bounciness:8,useNativeDriver:USE_NATIVE}).start();};
  const pressIn=()=>{if(disabled)return;Animated.timing(press,{toValue:1,duration:85,easing:easeOut,useNativeDriver:USE_NATIVE}).start();};
  const pressOut=()=>{Animated.spring(press,{toValue:hovering.current?-1:0,speed:30,bounciness:9,useNativeDriver:USE_NATIVE}).start();};
  const tx=press.interpolate({inputRange:[-1,0,1],outputRange:[-hoverDepth,0,depth]});
  const ty=press.interpolate({inputRange:[-1,0,1],outputRange:[-hoverDepth,0,depth]});
  const sTx=press.interpolate({inputRange:[-1,0,1],outputRange:[hoverDepth*0.65,0,0]});
  const sTy=press.interpolate({inputRange:[-1,0,1],outputRange:[hoverDepth*0.65,0,0]});
  const sOp=press.interpolate({inputRange:[-1,0,1],outputRange:[1,1,0.12]});
  const handlePress=(e)=>{if(disabled)return;if(onPress){haptic(hapticKind);onPress(e);}};
  return <Pressable accessibilityRole={accessibilityRole} accessibilityLabel={accessibilityLabel} disabled={disabled} onPress={handlePress} onHoverIn={hoverIn} onHoverOut={hoverOut} onPressIn={pressIn} onPressOut={pressOut} style={[style,!disabled&&WEB_POINTER,disabled&&{opacity:0.75}]}>
    <Animated.View pointerEvents="none" style={[shadowStyle,{opacity:sOp,transform:[{translateX:sTx},{translateY:sTy}]}]}/>
    <Animated.View style={[innerStyle,{transform:[{translateX:tx},{translateY:ty}]}]}>{children}</Animated.View>
  </Pressable>;
}

function NavIcon({id,color,size=20}){
  if(id==='home') return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4 10.6L12 4.2l8 6.4V18.8A1.8 1.8 0 0 1 18.2 20.6h-3.6v-5.5H9.4v5.5H5.8A1.8 1.8 0 0 1 4 18.8v-8.2Z" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>;
  if(id==='history') return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="8" stroke={color} strokeWidth="2.1"/>
    <Path d="M12 7.5V12l3 2" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>;
  if(id==='quick') return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 5.5v13M5.5 12h13" stroke={color} strokeWidth="2.6" strokeLinecap="round"/>
  </Svg>;
  if(id==='insights') return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6.5 18.5v-4.5M12 18.5V8.5M17.5 18.5v-7.5M4 19h16" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>;
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M5 6.5A1.5 1.5 0 0 1 6.5 5h3A1.5 1.5 0 0 1 11 6.5v3A1.5 1.5 0 0 1 9.5 11h-3A1.5 1.5 0 0 1 5 9.5v-3ZM13 6.5A1.5 1.5 0 0 1 14.5 5h3A1.5 1.5 0 0 1 19 6.5v3a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 13 9.5v-3ZM5 14.5A1.5 1.5 0 0 1 6.5 13h3a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 9.5 19h-3A1.5 1.5 0 0 1 5 17.5v-3ZM13 14.5A1.5 1.5 0 0 1 14.5 13h3a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5v-3Z" stroke={color} strokeWidth="2" strokeLinejoin="round"/>
  </Svg>;
}

const useReducedMotionWeb = () => {
  const [reduced,setReduced]=useState(()=>{
    if(Platform.OS==='web'&&typeof window!=='undefined'&&window.matchMedia){
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });
  React.useEffect(()=>{
    if(Platform.OS!=='web'||typeof window==='undefined'||!window.matchMedia)return;
    const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange=e=>setReduced(e.matches);
    if(mq.addEventListener)mq.addEventListener('change',onChange);
    else if(mq.addListener)mq.addListener(onChange);
    return ()=>{if(mq.removeEventListener)mq.removeEventListener('change',onChange);else if(mq.removeListener)mq.removeListener(onChange);};
  },[]);
  return reduced;
};

function DockItem({id,label,active,onPress,t,mouseX,reduced,compact}){
  const itemRef=React.useRef(null);
  const baseSize=compact?38:42;
  const maxSize=compact?46:52;
  const sizeAnim=React.useRef(new Animated.Value(baseSize)).current;
  const iconScale=React.useRef(new Animated.Value(1)).current;
  const pressScale=React.useRef(new Animated.Value(1)).current;
  const activeAnim=React.useRef(new Animated.Value(active?1:0)).current;
  const tipAnim=React.useRef(new Animated.Value(0)).current;
  const [hovered,setHovered]=useState(false);

  React.useEffect(()=>{
    if(reduced){activeAnim.setValue(active?1:0);return;}
    Animated.timing(activeAnim,{toValue:active?1:0,duration:190,easing:easePro,useNativeDriver:false}).start();
  },[active,reduced,activeAnim]);

  React.useEffect(()=>{
    if(Platform.OS!=='web'||reduced||mouseX===null){
      Animated.spring(sizeAnim,{toValue:baseSize,mass:0.1,stiffness:220,damping:20,useNativeDriver:false}).start();
      Animated.spring(iconScale,{toValue:1,mass:0.1,stiffness:220,damping:20,useNativeDriver:false}).start();
      return;
    }
    const el=itemRef.current;
    const bounds=el?.getBoundingClientRect?el.getBoundingClientRect():null;
    if(!bounds)return;
    const dist=mouseX-(bounds.x+bounds.width/2);
    const ratio=Math.max(0,1-Math.abs(dist)/100);
    const targetSize=baseSize+(maxSize-baseSize)*ratio;
    const targetIcon=1+0.16*ratio;
    Animated.spring(sizeAnim,{toValue:targetSize,mass:0.1,stiffness:220,damping:20,useNativeDriver:false}).start();
    Animated.spring(iconScale,{toValue:targetIcon,mass:0.1,stiffness:220,damping:20,useNativeDriver:false}).start();
  },[mouseX,reduced,baseSize,maxSize,sizeAnim,iconScale]);

  React.useEffect(()=>{
    Animated.timing(tipAnim,{toValue:hovered?1:0,duration:hovered?100:80,easing:easeOut,useNativeDriver:false}).start();
  },[hovered,tipAnim]);

  const pressIn=()=>{if(!reduced)Animated.timing(pressScale,{toValue:0.93,duration:90,easing:easePro,useNativeDriver:false}).start();};
  const pressOut=()=>{if(!reduced)Animated.timing(pressScale,{toValue:1,duration:160,easing:easePro,useNativeDriver:false}).start();};

  const isQuick=id==='quick';
  const bg=isQuick?(active?t.mint:t.coral):(active?t.navActiveBg:t.cardAlt);
  const iconColor=isQuick?(active?t.mintText:t.coralText):(active?t.navActiveIcon:t.navInactive);
  const emphasized=active||isQuick;
  const circleShadow=Platform.OS==='web'
    ? {
        boxShadow: t.isDark
          ? (emphasized
              ? '0 0 22px rgba(0, 0, 0, 0.72), 0 0 8px rgba(0, 0, 0, 0.50)'
              : '0 0 16px rgba(0, 0, 0, 0.58), 0 0 6px rgba(0, 0, 0, 0.38)')
          : (emphasized
              ? '0 0 20px rgba(23, 36, 58, 0.42), 0 0 7px rgba(23, 36, 58, 0.24)'
              : '0 0 15px rgba(23, 36, 58, 0.26), 0 0 5px rgba(23, 36, 58, 0.14)'),
      }
    : {
        shadowColor:'#000',
        shadowOffset:{width:0,height:0},
        shadowOpacity:t.isDark?(emphasized?0.62:0.48):(emphasized?0.36:0.22),
        shadowRadius:emphasized?10:7,
        elevation:emphasized?9:6,
      };

  return <View style={s.dockSlot}>
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{selected:active}}
      onPress={e=>{haptic('select');onPress?.(e);}}
      onHoverIn={()=>setHovered(true)}
      onHoverOut={()=>setHovered(false)}
      onPressIn={pressIn}
      onPressOut={pressOut}
      style={[s.dockHit,WEB_POINTER]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          s.dockTip,
          {backgroundColor:t.card,borderColor:t.cardBorder,opacity:tipAnim,bottom:Animated.add(sizeAnim,10),transform:[{translateY:tipAnim.interpolate({inputRange:[0,1],outputRange:[4,0]})}]},
        ]}
      >
        <Txt numberOfLines={1} style={[s.dockTipText,{color:t.ink}]}>{label}</Txt>
      </Animated.View>
      <Animated.View
        ref={itemRef}
        style={[
          s.dockCircle,
          circleShadow,
          {width:sizeAnim,height:sizeAnim,backgroundColor:bg,transform:[{translateY:activeAnim.interpolate({inputRange:[0,1],outputRange:[0,-2.5]})},{scale:pressScale}]},
        ]}
      >
        <Animated.View style={{transform:[{scale:iconScale}]}}>
          <NavIcon id={id} color={iconColor} size={isQuick?20:19}/>
        </Animated.View>
      </Animated.View>
    </Pressable>
    <Animated.View style={[s.dockActiveDot,{backgroundColor:t.coral,opacity:activeAnim,transform:[{scaleX:activeAnim.interpolate({inputRange:[0,1],outputRange:[0.2,1]})},{scaleY:activeAnim.interpolate({inputRange:[0,1],outputRange:[0.4,1]})}]}]}/>
  </View>;
}

function FloatingDock({items,activeScreen,onNavigate,t,bottomPad,compact}){
  const [mouseX,setMouseX]=useState(null);
  const reduced=useReducedMotionWeb();
  const webMouseProps=Platform.OS==='web'?{
    onMouseMove:e=>setMouseX(e.nativeEvent?.clientX ?? e.clientX ?? e.pageX ?? null),
    onMouseLeave:()=>setMouseX(null),
  }:null;
  return <View {...webMouseProps} accessibilityRole="tablist" style={[s.dock,{height:68+bottomPad,paddingBottom:bottomPad,backgroundColor:t.navBg,borderColor:t.navBorder}]}>
    {items.map(([id,label])=>(
      <DockItem
        key={id}
        id={id}
        label={label}
        active={activeScreen===id||(id==='history'&&activeScreen==='detail')}
        onPress={()=>onNavigate(id)}
        t={t}
        mouseX={mouseX}
        reduced={reduced}
        compact={compact}
      />
    ))}
  </View>;
}

const C = { paper:'#FFFCF9', card:'#FFFFFF', ink:'#17243A', muted:'#737D8B', line:'#ECE9E5', blue:'#B13A49', blueDark:'#D95362', mint:'#B1EDE8', mintInk:'#2D6C68', coral:'#FF6978', coralBg:'#FFE9EB', navy:'#2B353A' };
const LIGHT = {
  isDark:false, paper:'#FFFCF9', stage:'#17243A', stageBorder:'#17243A', stageText:'#FFFCF9', stageSub:'#B8C5D6', stageKicker:'#93A7BE',
  card:'#FFFFFF', cardAlt:'#F2EFEA', cardBorder:'#17243A', shadow:'#17243A', divider:'#E6E4DF',
  ink:'#17243A', muted:'#737D8B', textBtn:'#B13A49', badgeBg:'#F2EFEA',
  darkCard:'#17243A', darkCardBorder:'#17243A', darkCardShadow:'#B1EDE8', darkCardShadowBorder:'#17243A', darkCardText:'#FFFCF9', darkCardSub:'#B8C5D6',
  mint:'#B1EDE8', mintInk:'#2D6C68', mintText:'#17243A', mintBody:'#1F3B3A', mintShadow:'#17243A',
  coral:'#FF6978', coralText:'#17243A', coralShadow:'#17243A', coralBg:'#FFE9EB', coralBgText:'#8E2431',
  emptyBg:'#F7F4EE', emptyBorder:'#93A2B2',
  inputBg:'#FFFCF9', inputBorder:'#D3D9D6', inputFocus:'#17243A', inputIconBg:'#F2EFEA', inputIconBorder:'#E3E6E3', placeholder:'#9AA4B0',
  chipBg:'#FFFCF9', chipBorder:'#D3D9D6', chipText:'#526072',
  navBg:'#FFFCF9', navBorder:'#17243A', navActiveBg:'#17243A', navActiveIcon:'#B1EDE8', navInactive:'#5E6C7E',
  toastBg:'#17243A', toastText:'#FFFCF9', toastBorder:'#B1EDE8',
  dashLine:'#CBD1CE', notchBg:'#FFFCF9', notchBorder:'#17243A',
  switchOff:'#D5DCD8', switchThumb:'#17243A',
  signOutBg:'#FFE9EB', signOutBorder:'#FF6978', signOutText:'#8E2431',
};
const DARK = {
  isDark:true, paper:'#0D1522', stage:'#09101B', stageBorder:'#23344F', stageText:'#F3F7FB', stageSub:'#9FB1C8', stageKicker:'#7D93AE',
  card:'#152236', cardAlt:'#0F1A2B', cardBorder:'#364F70', shadow:'#223652', divider:'#263954',
  ink:'#F3F7FB', muted:'#94A6BE', textBtn:'#FF8793', badgeBg:'#1C2C45',
  darkCard:'#111D30', darkCardBorder:'#B1EDE8', darkCardShadow:'#2D6C68', darkCardShadowBorder:'#B1EDE8', darkCardText:'#F3F7FB', darkCardSub:'#9FB1C8',
  mint:'#B1EDE8', mintInk:'#0F2426', mintText:'#0D1B22', mintBody:'#163234', mintShadow:'#2D6C68',
  coral:'#FF6978', coralText:'#0E1826', coralShadow:'#8C2B38', coralBg:'#381E27', coralBgText:'#FFA9B2',
  emptyBg:'#111C2D', emptyBorder:'#38506E',
  inputBg:'#0E1828', inputBorder:'#304868', inputFocus:'#B1EDE8', inputIconBg:'#1B2B43', inputIconBorder:'#304868', placeholder:'#6E839D',
  chipBg:'#111D30', chipBorder:'#304868', chipText:'#B2C3D8',
  navBg:'#0A111D', navBorder:'#2C415E', navActiveBg:'#B1EDE8', navActiveIcon:'#0D1522', navInactive:'#7F95AF',
  toastBg:'#B1EDE8', toastText:'#0D1522', toastBorder:'#09101B',
  dashLine:'#364F70', notchBg:'#0D1522', notchBorder:'#364F70',
  switchOff:'#283C57', switchThumb:'#F3F7FB',
  signOutBg:'#351B24', signOutBorder:'#FF6978', signOutText:'#FFB0B8',
};
const ThemeContext = React.createContext({ t: LIGHT, isDark: false, theme: 'Warm light', setTheme: () => {} });
const useTheme = () => React.useContext(ThemeContext);
function BrandLockup({height=28,inkColor=C.ink,markColor=C.coral}){
  const markSize=Math.round(height*0.96);
  return <View style={s.lockupRow}>
    <Svg width={markSize} height={markSize} viewBox="95.5 120 80 80">
      <Path d={snagLockupPaths[0]} fill={markColor}/>
      <Path d={snagLockupPaths[1]} fill={markColor}/>
    </Svg>
    <View style={s.wordRow}>
      <Text style={[s.wordTitle,{color:inkColor}]}>SNAG</Text>
      <View style={[s.wordDot,{backgroundColor:markColor}]}/>
    </View>
  </View>;
}
const initialSnags = [
  {id:1,task:'Clean up duplicate rows in sales data',blocker:'Unclear merge keys',minutes:35,category:'Data wrangling',date:'Today',project:'Q3 reporting'},
  {id:2,task:'Run the weekly retention notebook',blocker:'Python environment mismatch',minutes:50,category:'Environment',date:'Yesterday',project:'Retention analysis'},
  {id:3,task:'Share a Pandas summary with the team',blocker:'Waiting on access approval',minutes:20,category:'Waiting',date:'Dec 22',project:'Team dashboard'},
  {id:4,task:'Refresh the customer cohort chart',blocker:'Notebook kernel kept restarting',minutes:15,category:'Environment',date:'Dec 21',project:'Retention analysis'},
  {id:5,task:'Join two monthly exports',blocker:'Column names changed again',minutes:25,category:'Data wrangling',date:'Dec 20',project:'Q3 reporting'},
];
const fixIdeas = [
 {id:'env',title:'Create a reusable Python environment template',desc:'Pin your Python, Pandas, and Jupyter versions so every project starts in a familiar place.',icon:'⌘'},
 {id:'merge',title:'Keep a tiny merge keys checklist',desc:'Note the expected keys and row count before merging exports in Pandas.',icon:'⤢'},
 {id:'focus',title:'Batch access requests before deep work',desc:'Send tool and data access requests together, then use the wait time for a smaller task.',icon:'↗'},
];
const categories = ['Data wrangling','Environment','Waiting','Focus','Tools','Other'];
const minsLabel = n => n >= 60 ? `${Math.floor(n/60)}h${n%60 ? ` ${n%60}m` : ''}` : `${n} min`;
const categoryMeta = { 'Data wrangling':{icon:'{}',bg:'#DDF6F2',color:C.mintInk}, Environment:{icon:'⌘',bg:C.mint,color:C.mintInk}, Waiting:{icon:'◷',bg:C.coralBg,color:C.blue}, Focus:{icon:'◉',bg:'#E0F7F4',color:C.mintInk}, Tools:{icon:'⚙',bg:'#F1EFEB',color:'#526477'}, Other:{icon:'↗',bg:C.coralBg,color:C.blue} };
const categoryIcon = category => categoryMeta[category] || categoryMeta.Other;
function getExpoHost() {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri || typeof hostUri !== 'string') return '';
  try {
    return new URL(`http://${hostUri}`).hostname;
  } catch {
    return hostUri.split(':')[0] || '';
  }
}
const expoHost = getExpoHost();
const appHost = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hostname : expoHost;
const railwayApi = 'https://snag-production-f0b62e71.up.railway.app/api';
const isRailwayHost = appHost.endsWith('.up.railway.app');
const defaultApi = isRailwayHost || (Platform.OS !== 'web' && !expoHost)
  ? railwayApi
  : `http://${appHost || 'localhost'}:4100/api`;
const API_BASE = (process.env.EXPO_PUBLIC_API_URL || defaultApi).replace(/\/$/, '');
const readAuthToken=()=>Platform.OS==='web'?AsyncStorage.getItem('snag-token'):SecureStore.getItemAsync('snag-token');
const writeAuthToken=value=>Platform.OS==='web'?AsyncStorage.setItem('snag-token',value):SecureStore.setItemAsync('snag-token',value);
const removeAuthToken=()=>(Platform.OS==='web'?AsyncStorage.removeItem('snag-token'):SecureStore.deleteItemAsync('snag-token')).catch(()=>{});
async function apiRequest(path,{method='GET',token,body,timeout=12000}={}){
  const controller=typeof AbortController!=='undefined'?new AbortController():null;
  const timer=controller?setTimeout(()=>controller.abort(),timeout):null;
  let response;
  try {
    response=await fetch(`${API_BASE}${path}`,{
      method,
      headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},
      ...(body?{body:JSON.stringify(body)}:{}),
      ...(controller?{signal:controller.signal}:{}),
    });
  } catch (error) {
    const isTimeout=error?.name==='AbortError';
    const message=isTimeout
      ? 'SNAG’s server is taking too long to respond. Please try again.'
      : `Can’t reach SNAG’s server at ${API_BASE}. Please check your connection and try again.`;
    throw Object.assign(new Error(message),{isTimeout,isNetwork:!isTimeout});
  } finally {
    if(timer)clearTimeout(timer);
  }
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
    throw Object.assign(new Error(data.error||'Something went wrong. Please try again.'),{status:response.status});
  }
  return data;
}

function SnagSplash({bg,ready,onDone}){
  const join=React.useRef(new Animated.Value(0)).current;
  const fade=React.useRef(new Animated.Value(1)).current;
  const stage=React.useRef(new Animated.Value(0)).current;
  const doneRef=React.useRef(false);
  const [laidOut,setLaidOut]=useState(false);
  const [reducedMotion,setReducedMotion]=useState(null);
  const [finished,setFinished]=useState(false);
  const useNative=Platform.OS!=='web';
  const finish=React.useCallback(()=>{
    if(doneRef.current)return;
    doneRef.current=true;
    onDone();
  },[onDone]);

  // Fallback in case onLayout is delayed on certain Android OEMs.
  React.useEffect(()=>{
    const timer=setTimeout(()=>setLaidOut(true),800);
    return ()=>clearTimeout(timer);
  },[]);

  // Start the animation only after the React splash has replaced the system splash.
  React.useEffect(()=>{
    if(!laidOut)return;
    let active=true;
    const motion=useNative
      ? Promise.race([
          AccessibilityInfo.isReduceMotionEnabled().catch(()=>false),
          new Promise(resolve=>setTimeout(()=>resolve(false),300)),
        ])
      : Promise.resolve(typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const hideNative=useNative
      ? Promise.race([
          SplashScreen.hideAsync().catch(()=>{}),
          new Promise(resolve=>setTimeout(resolve,500)),
        ])
      : Promise.resolve();
    Promise.all([motion,hideNative])
      .then(([reduced])=>{if(active)setReducedMotion(Boolean(reduced));});
    return ()=>{active=false;};
  },[laidOut,useNative]);

  React.useEffect(()=>{
    if(reducedMotion===null)return;
    if(reducedMotion){
      join.setValue(1);stage.setValue(1);setFinished(true);
      return;
    }
    let settled=false;
    const markFinished=()=>{if(!settled){settled=true;setFinished(true);}};
    const animation=Animated.parallel([
      Animated.timing(stage,{toValue:1,duration:850,easing:Easing.out(Easing.cubic),useNativeDriver:useNative}),
      Animated.timing(join,{toValue:1,duration:680,easing:Easing.bezier(0.22,0.8,0.25,1),useNativeDriver:useNative}),
    ]);
    const fallback=setTimeout(markFinished,1200);
    animation.start(()=>markFinished());
    return ()=>{settled=true;clearTimeout(fallback);animation.stop();};
  },[reducedMotion,join,stage,useNative]);

  React.useEffect(()=>{
    if(!finished||!ready)return;
    if(reducedMotion){finish();return;}
    const fallback=setTimeout(finish,450);
    const exit=Animated.timing(fade,{toValue:0,duration:300,easing:Easing.inOut(Easing.cubic),useNativeDriver:useNative});
    exit.start(()=>{clearTimeout(fallback);finish();});
    return ()=>{clearTimeout(fallback);exit.stop();};
  },[finished,ready,reducedMotion,fade,finish,useNative]);

  const upper={
    opacity:join.interpolate({inputRange:[0,0.35,1],outputRange:[0,1,1]}),
    transform:[
      {translateX:join.interpolate({inputRange:[0,1],outputRange:[-14,0]})},
      {translateY:join.interpolate({inputRange:[0,1],outputRange:[-9,0]})},
    ],
  };
  const lower={
    opacity:join.interpolate({inputRange:[0,0.35,1],outputRange:[0,1,1]}),
    transform:[
      {translateX:join.interpolate({inputRange:[0,1],outputRange:[14,0]})},
      {translateY:join.interpolate({inputRange:[0,1],outputRange:[9,0]})},
    ],
  };
  const wordmark={
    opacity:join.interpolate({inputRange:[0,0.5,1],outputRange:[0,0,1]}),
    transform:[{translateY:join.interpolate({inputRange:[0,1],outputRange:[5,0]})}],
  };
  const markScale=join.interpolate({inputRange:[0,0.75,1],outputRange:[0.96,1.025,1]});
  const mark=(index)=>{
    const gradId=`splashCoral-${index}`;
    return (
      <Svg width="100%" height="100%" viewBox="95.5 120 80 80">
        <Defs><LinearGradient id={gradId} x1="0%" y1="0%" x2="80%" y2="100%">
          <Stop offset="0" stopColor="#FF929C"/>
          <Stop offset="0.52" stopColor="#FF6978"/>
          <Stop offset="1" stopColor="#E95169"/>
        </LinearGradient></Defs>
        <Path d={snagLockupPaths[index]} fill={`url(#${gradId})`}/>
      </Svg>
    );
  };
  return <Animated.View onLayout={()=>setLaidOut(true)}
    pointerEvents={finished&&ready?'none':'auto'}
    accessibilityLabel="Loading SNAG" style={[s.splashOverlay,{backgroundColor:bg||'#17243A',opacity:fade}]}>
    <Animated.View style={[s.splashBg,{
      opacity:stage.interpolate({inputRange:[0,1],outputRange:[0.45,1]}),
      transform:[{scale:stage.interpolate({inputRange:[0,1],outputRange:[1.035,1]})}],
    }]}>
      <Image source={require('./assets/brand/snag-splash-stage.png')} resizeMode="cover" fadeDuration={0}
        style={{width:'100%',height:'100%'}}/>
    </Animated.View>
    <View style={s.splashMarkWrap}>
      <View style={s.splashMarkIcon}>
        <Animated.View style={[StyleSheet.absoluteFill,{transform:[{scale:markScale}]}]}>
          <Animated.View style={[StyleSheet.absoluteFill,upper]}>{mark(0)}</Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill,lower]}>{mark(1)}</Animated.View>
        </Animated.View>
      </View>
      <Animated.View style={[s.splashWordmark,wordmark]}>
        <Svg width="100%" height="100%" viewBox="196 124 208 70">
          <Path d={snagLockupPaths[2]} fill="#FFFCF9"/>
        </Svg>
      </Animated.View>
      {finished&&!ready&&<View style={s.splashWaiting}>
        <ActivityIndicator color="#B1EDE8" size="small"/>
        <Text numberOfLines={1} style={{color:'#B8C5D6',fontFamily:'SmoochSans_600SemiBold',fontSize:17}}>Getting things ready</Text>
      </View>}
    </View>
  </Animated.View>;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ SmoochSans_600SemiBold, SmoochSans_700Bold, SmoochSans_800ExtraBold, SmoochSans_900Black });
  const ready = fontsLoaded || Boolean(fontError);
  React.useEffect(() => {
    if (!USE_NATIVE || ready) return;
    const timer = setTimeout(() => { SplashScreen.hideAsync().catch(() => {}); }, 4000);
    return () => clearTimeout(timer);
  }, [ready]);
  if (!ready) return <SafeAreaProvider><View style={{flex:1,backgroundColor:C.ink}}/></SafeAreaProvider>;
  return <SafeAreaProvider><View style={{flex:1,backgroundColor:C.ink}}><SNAG /></View></SafeAreaProvider>;
}
function SNAG() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const systemScheme = useColorScheme();
  const [screen,setScreen] = useState('auth');
  const [snags,setSnags] = useState([]);
  const [authUser,setAuthUser] = useState(null);
  const [authToken,setAuthToken] = useState(null);
  const [authMode,setAuthMode] = useState('otp');
  const [otpStep,setOtpStep] = useState('email');
  const [otpCode,setOtpCode] = useState('');
  const [devCode,setDevCode] = useState('');
  const [authForm,setAuthForm] = useState({name:'',email:'',phone:'',password:''});
  const [introForm,setIntroForm] = useState({name:'',age:''});
  const [authError,setAuthError] = useState('');
  const [authBusy,setAuthBusy] = useState(false);
  const [authLoading,setAuthLoading] = useState(true);
  const [splashDone,setSplashDone] = useState(false);
  const handleSplashDone = React.useCallback(()=>setSplashDone(true),[]);
  const [adminData,setAdminData] = useState(null);
  const [adminReload,setAdminReload] = useState(0);
  const [adminBusy,setAdminBusy] = useState(false);
  const [adminError,setAdminError] = useState('');
  const [fixes,setFixes] = useState({});
  const [selected,setSelected] = useState(null);
  const [filter,setFilter] = useState('All');
  const [query,setQuery] = useState('');
  const [toast,setToast] = useState('');
  const toastTimer = React.useRef(null);
  const [reminders,setReminders] = useState(true);
  const [goal,setGoal] = useState(3);
  const [theme,setThemeState] = useState('Warm light');
  const setTheme = next => { setThemeState(next); AsyncStorage.setItem('snag-theme',next).catch(()=>{}); };
  React.useEffect(()=>{AsyncStorage.getItem('snag-theme').then(value=>{if(value==='Warm light'||value==='Dark'||value==='System')setThemeState(value);}).catch(()=>{});},[]);
  const isDark = theme === 'Dark' || (theme === 'System' && systemScheme === 'dark');
  const t = isDark ? DARK : LIGHT;
  const themeCtx = useMemo(()=>({t,isDark,theme,setTheme}),[t,isDark,theme]);
  React.useEffect(()=>{AsyncStorage.getItem('snag-fixes').then(value=>{if(value)setFixes(JSON.parse(value));}).catch(()=>{});},[]);
  React.useEffect(()=>{AsyncStorage.setItem('snag-fixes',JSON.stringify(fixes)).catch(()=>{});},[fixes]);
  const nextScreenFor = user => !user?.profileCompleted ? 'onboarding-profile' : (user?.notificationsEnabled === null ? 'onboarding-notifications' : 'home');
  const startupNoticeRef = React.useRef('');
  React.useEffect(()=>{
    let active=true;
    readAuthToken()
      .then(async token=>{
        if(!token)return;
        const [meResult,snagsResult]=await Promise.allSettled([
          apiRequest('/auth/me',{token,timeout:8000}),
          apiRequest('/snags',{token,timeout:8000}),
        ]);
        if(meResult.status==='rejected'){
          const error=meResult.reason;
          if(error?.status===401||error?.status===403){
            await removeAuthToken();
          }else{
            startupNoticeRef.current=error?.message||'Couldn’t reach SNAG’s server. Please try again.';
          }
          return;
        }
        const me=meResult.value;
        if(active){
          setAuthToken(token);
          setAuthUser(me.user);
          if(snagsResult.status==='fulfilled'){
            setSnags(snagsResult.value.snags);
          }else{
            startupNoticeRef.current='Signed in, but couldn’t refresh your snags right now.';
          }
          if(typeof me.user.notificationsEnabled==='boolean')setReminders(me.user.notificationsEnabled);
          setIntroForm({name:me.user.profileCompleted?me.user.name:'',age:me.user.age?String(me.user.age):''});
          setScreen(nextScreenFor(me.user));
        }
      })
      .catch(async()=>{await removeAuthToken();})
      .finally(()=>{if(active)setAuthLoading(false);});
    return()=>{active=false;};
  },[]);
  React.useEffect(()=>{if(screen!=='admin'||!authToken)return;let active=true;setAdminBusy(true);setAdminError('');apiRequest('/admin/summary',{token:authToken}).then(data=>{if(active)setAdminData(data);}).catch(error=>{if(active)setAdminError(error.message);}).finally(()=>{if(active)setAdminBusy(false);});return()=>{active=false;};},[screen,authToken,adminReload]);
  const [form,setForm] = useState({task:'',blocker:'',minutes:15,category:'Data wrangling',project:''});
  const [editing,setEditing] = useState(null);
  const isAuth = screen === 'auth' && !authUser;
  const isOnboarding = screen === 'onboarding-profile' || screen === 'onboarding-notifications';
  const isFlowScreen = isAuth || isOnboarding;
  const isWideAuth = isFlowScreen && width >= 860;
  const maxWidth = isFlowScreen ? Math.min(width, 520) : Math.min(width, 560);
  const bodyPad = width < 360 ? 16 : 20;
  const scrollRef = React.useRef(null);
  React.useEffect(()=>{scrollRef.current?.scrollTo({y:0,animated:false});},[screen]);
  const notify = (message, duration = 2200) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(()=>setToast(''),duration);
  };
  React.useEffect(()=>{
    if(splashDone&&startupNoticeRef.current){
      const msg=startupNoticeRef.current;
      startupNoticeRef.current='';
      notify(msg,4000);
    }
  },[splashDone]);
  React.useEffect(()=>()=>{if(toastTimer.current)clearTimeout(toastTimer.current);},[]);
  const go = target => { setScreen(target); if(target!=='detail')setSelected(null); if(target==='quick'&&!editing) setForm({task:'',blocker:'',minutes:15,category:'Data wrangling',project:''}); };
  const openEdit = item => { setEditing(item.id); setForm({task:item.task,blocker:item.blocker,minutes:item.minutes,category:item.category,project:item.project||''}); setScreen('quick'); };
  const enterSession = async (result) => {
    await writeAuthToken(result.token);
    setAuthToken(result.token);
    setAuthUser(result.user);
    if (typeof result.user.notificationsEnabled === 'boolean') setReminders(result.user.notificationsEnabled);
    setIntroForm({name:result.user.profileCompleted?result.user.name:'',age:result.user.age?String(result.user.age):''});
    setAuthForm({name:'',email:'',phone:'',password:''});
    setOtpStep('email');setOtpCode('');setDevCode('');
    setScreen(nextScreenFor(result.user));
    try { const rows=await apiRequest('/snags',{token:result.token}); setSnags(rows.snags); } catch(error){ setToast(error.message); }
  };
  const requestOtp = async () => {
    setAuthError('');
    const raw=authForm.phone.trim();
    const digits=raw.replace(/\D/g,'');
    if(digits.length<10||digits.length>15){setAuthError('Enter a valid phone number (10–15 digits).');return;}
    const phone=raw.startsWith('+')?`+${digits}`:digits;
    setAuthBusy(true);
    try{
      const result=await apiRequest('/auth/otp/request',{method:'POST',body:{phone}});
      setAuthForm(old=>({...old,phone:result.phone||phone}));
      setOtpStep('code');setOtpCode('');setDevCode(result.devCode||'');
      notify(result.smsSent?'Code’s on the way via SMS.':'Your 6-digit code is ready.');
    }catch(error){setAuthError(error.message);}
    finally{setAuthBusy(false);}
  };
  const verifyOtp = async () => {
    setAuthError('');
    const raw=authForm.phone.trim();
    const digits=raw.replace(/\D/g,'');
    const phone=raw.startsWith('+')?`+${digits}`:digits;
    const code=otpCode.replace(/\D/g,'');
    if(code.length!==6){setAuthError('Enter all 6 digits to continue.');return;}
    setAuthBusy(true);
    try{
      const result=await apiRequest('/auth/otp/verify',{method:'POST',body:{phone,code}});
      await enterSession(result);
    }catch(error){setAuthError(error.message);}
    finally{setAuthBusy(false);}
  };
  const submitAuth = async () => {
    if(authMode==='otp'){ if(otpStep==='email') return requestOtp(); return verifyOtp(); }
    setAuthError('');
    const name=authForm.name.trim(),email=authForm.email.trim().toLowerCase(),password=authForm.password;
    if(!email||!password||(authMode==='register'&&!name)){setAuthError('Fill in the required fields to continue.');return;}
    if(authMode==='register'&&password.length<10){setAuthError('Choose a password with at least 10 characters.');return;}
    setAuthBusy(true);
    try{const result=await apiRequest(authMode==='register'?'/auth/register':'/auth/login',{method:'POST',body:{name,email,password}});await enterSession(result);}
    catch(error){setAuthError(error.message);}
    finally{setAuthBusy(false);}
  };
  const saveOnboardingProfile = async () => {
    setAuthError('');
    const name=introForm.name.trim();
    const age=Number(introForm.age.trim());
    if(!name){setAuthError('Enter your name to continue.');return;}
    if(!Number.isInteger(age)||age<13||age>120){setAuthError('Enter a valid age between 13 and 120.');return;}
    setAuthBusy(true);
    try{
      const result=await apiRequest('/auth/profile',{method:'PUT',token:authToken,body:{name,age}});
      setAuthUser(result.user);
      setScreen(result.user.notificationsEnabled===null?'onboarding-notifications':'home');
    }catch(error){setAuthError(error.message);}
    finally{setAuthBusy(false);}
  };
  const saveNotifications = async (wantEnable) => {
    setAuthError('');
    setAuthBusy(true);
    let enabled = false;
    try{
      if(wantEnable){
        if(Platform.OS==='web'&&typeof window!=='undefined'&&'Notification' in window){
          if(Notification.permission==='granted'){enabled=true;}
          else if(Notification.permission==='denied'){enabled=false;notify('Notifications are blocked in your browser settings.');}
          else{const perm=await Notification.requestPermission();enabled=perm==='granted';if(!enabled)notify('You can turn notifications on anytime in Profile.');}
        }else{
          enabled=true;
        }
      }
      const result=await apiRequest('/auth/notifications',{method:'PUT',token:authToken,body:{enabled}});
      setAuthUser(result.user);
      setReminders(enabled);
      setScreen('home');
      if(enabled)notify('Notifications turned on.');
    }catch(error){setAuthError(error.message);}
    finally{setAuthBusy(false);}
  };
  const signOut=async()=>{await removeAuthToken();setAuthToken(null);setAuthUser(null);setSnags([]);setScreen('auth');setAuthMode('otp');setOtpStep('email');setOtpCode('');setDevCode('');setAuthError('');};
  const saveSnag = async () => {
    if(!form.task.trim() || !form.blocker.trim()){notify('Add what you were doing and what got in the way.');return;}
    if(!authToken){notify('Please sign in again.');setScreen('auth');return;}
    try{const payload={...form,task:form.task.trim(),blocker:form.blocker.trim(),project:form.project.trim()};const result=await apiRequest(editing?`/snags/${editing}`:'/snags',{method:editing?'PUT':'POST',token:authToken,body:payload});if(editing){setSnags(old=>old.map(x=>x.id===editing?result.snag:x));notify('Updated — looking good.');}else{setSnags(old=>[result.snag,...old]);notify('Got it — saved and out of your head.');}setEditing(null);setScreen('home');}
    catch(error){notify(error.message);}
  };
  const chrome={user:authUser,go,pad:bodyPad};
  const content = () => {
    if(screen==='auth') return authLoading?<View style={[s.authLoading,{backgroundColor:t.stage}]}/>:<AuthScreen mode={authMode} setMode={mode=>{setAuthMode(mode);setAuthError('');if(mode==='otp'){setOtpStep('email');setOtpCode('');setDevCode('');}}} otpStep={otpStep} setOtpStep={step=>{setOtpStep(step);setAuthError('');}} otpCode={otpCode} setOtpCode={setOtpCode} devCode={devCode} resendOtp={requestOtp} form={authForm} setForm={setAuthForm} error={authError} busy={authBusy} submit={submitAuth} isWide={isWideAuth}/>;
    if(screen==='onboarding-profile') return <OnboardingProfile form={introForm} setForm={setIntroForm} error={authError} busy={authBusy} submit={saveOnboardingProfile} isWide={isWideAuth}/>;
    if(screen==='onboarding-notifications') return <OnboardingNotifications error={authError} busy={authBusy} onAllow={()=>saveNotifications(true)} onSkip={()=>saveNotifications(false)} isWide={isWideAuth}/>;
    if(screen==='home') return <Home snags={snags} go={go} open={setSelected} user={authUser} chrome={chrome} />;
    if(screen==='quick') return <Quick form={form} setForm={setForm} save={saveSnag} editing={editing} chrome={chrome} />;
    if(screen==='history') return <History snags={snags} go={go} filter={filter} setFilter={setFilter} query={query} setQuery={setQuery} open={setSelected} chrome={chrome} />;
    if(screen==='insights') return <Insights snags={snags} go={go} compact={width<360} chrome={chrome} />;
    if(screen==='library') return <Library fixes={fixes} setFixes={setFixes} notify={notify} chrome={chrome} />;
    if(screen==='profile') return <Profile reminders={reminders} setReminders={setReminders} goal={goal} setGoal={setGoal} theme={theme} setTheme={setTheme} notify={notify} snags={snags} user={authUser} go={go} signOut={signOut} chrome={chrome}/>;
    if(screen==='admin'&&authUser?.role==='admin') return <AdminPage data={adminData} busy={adminBusy} error={adminError} retry={()=>setAdminReload(value=>value+1)} chrome={chrome} />;
    if(screen==='detail'&&selected) return <Detail item={selected} back={()=>go('history')} edit={()=>openEdit(selected)} chrome={chrome} />;
    return null;
  };
  const nav = [['home','Home'],['history','History'],['quick','Quick snag'],['insights','Insights'],['library','Fix library']];
  const hasNav = Boolean(authUser && !isOnboarding);
  const navBottomPad = Math.max(insets.bottom, 10);
  return <ThemeContext.Provider value={themeCtx}><View style={[s.root,{backgroundColor:!splashDone?C.ink:isFlowScreen?t.paper:t.stage}]}><SafeAreaView style={[s.safe,{backgroundColor:!splashDone?C.ink:isFlowScreen?t.paper:t.stage}]} edges={isFlowScreen?['top','left','right','bottom']:['top','left','right']}><StatusBar barStyle={!splashDone?'light-content':(isFlowScreen&&!t.isDark?'dark-content':'light-content')} backgroundColor={!splashDone?C.ink:isFlowScreen?t.paper:t.stage}/>
    <View style={[s.app,{maxWidth,paddingHorizontal:0,backgroundColor:t.paper},isFlowScreen&&{backgroundColor:t.paper}]}>
      <KeyboardAvoidingView style={[s.flex,{overflow:'hidden'}]} behavior={Platform.OS==='ios'?'padding':undefined} keyboardVerticalOffset={8}>
        <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.scroll,{paddingBottom:isFlowScreen?0:(hasNav?24:24),backgroundColor:t.paper},isFlowScreen&&{flexGrow:1}]}><ScreenTransition screenKey={screen} style={isFlowScreen?{flexGrow:1}:undefined}>{content()}</ScreenTransition></ScrollView>
      </KeyboardAvoidingView>
      {hasNav&&<FloatingDock items={nav} activeScreen={screen} onNavigate={go} t={t} bottomPad={navBottomPad} compact={width<380}/>}
      <AnimatedToast message={toast} bottom={(hasNav?86:24)+navBottomPad} t={t}/>
    </View>
  </SafeAreaView>{!splashDone&&<SnagSplash bg={C.ink} ready={!authLoading} onDone={handleSplashDone}/>}</View></ThemeContext.Provider>;
}
function Txt({children,style,...props}){const {t}=useTheme();const weight=Number(StyleSheet.flatten(style)?.fontWeight||600);const fontFamily=weight>=850?'SmoochSans_900Black':weight>=750?'SmoochSans_800ExtraBold':weight>=650?'SmoochSans_700Bold':'SmoochSans_600SemiBold';return <Text {...props} style={[s.text,{color:t.ink},style,{fontFamily,fontWeight:'normal'}]}>{children}</Text>}
function HardCard({children,bg,shadow=4,shadowColor,shadowBorder=null,borderColor,radius=20,border=2,style,outerStyle,overflow='visible',hoverable=false}){
  const {t}=useTheme();
  const fill=bg??t.card;
  const stroke=borderColor??t.cardBorder;
  const sColor=shadowColor??t.shadow;
  const hover=React.useRef(new Animated.Value(0)).current;
  const onHoverIn=()=>{if(!hoverable)return;Animated.spring(hover,{toValue:1,speed:32,bounciness:9,useNativeDriver:USE_NATIVE}).start();};
  const onHoverOut=()=>{if(!hoverable)return;Animated.spring(hover,{toValue:0,speed:28,bounciness:8,useNativeDriver:USE_NATIVE}).start();};
  const card=<>
    {shadow>0&&<Animated.View pointerEvents="none" style={[s.hardShadow,{top:shadow,left:shadow,right:-shadow,bottom:-shadow,borderRadius:radius,backgroundColor:sColor},shadowBorder&&{borderWidth:1.75,borderColor:shadowBorder},hoverable&&{transform:[{translateX:hover.interpolate({inputRange:[0,1],outputRange:[0,2]})},{translateY:hover.interpolate({inputRange:[0,1],outputRange:[0,2]})}]}]}/>}
    <Animated.View style={[s.hardInner,{backgroundColor:fill,borderRadius:radius,borderWidth:border,borderColor:stroke,overflow},style,hoverable&&{transform:[{translateX:hover.interpolate({inputRange:[0,1],outputRange:[0,-1.5]})},{translateY:hover.interpolate({inputRange:[0,1],outputRange:[0,-1.5]})}]}]}>{children}</Animated.View>
  </>;
  if(!hoverable)return <View style={[s.hardOuter,shadow>0&&{marginRight:shadow,marginBottom:shadow},outerStyle]}>{card}</View>;
  return <Pressable onHoverIn={onHoverIn} onHoverOut={onHoverOut} style={[s.hardOuter,shadow>0&&{marginRight:shadow,marginBottom:shadow},outerStyle]}>{card}</Pressable>;
}
function TicketTear({inset=18}){
  const {t}=useTheme();
  return <View style={[s.ticketTear,{marginHorizontal:-inset}]}>
    <View style={[s.ticketNotchLeft,{backgroundColor:t.notchBg,borderColor:t.notchBorder}]}/>
    <View style={[s.ticketDashLine,{borderColor:t.dashLine}]}/>
    <View style={[s.ticketNotchRight,{backgroundColor:t.notchBg,borderColor:t.notchBorder}]}/>
  </View>;
}
function NativeStageDotGrid({isDark}){
  const {width,height}=useWindowDimensions();
  const drift=React.useRef(new Animated.Value(0)).current;
  React.useEffect(()=>{
    let active=true;
    let animation;
    AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
      if(!active||reduced)return;
      animation=Animated.loop(Animated.sequence([
        Animated.timing(drift,{toValue:1,duration:3200,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),
        Animated.timing(drift,{toValue:0,duration:3200,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),
      ]));
      animation.start();
    }).catch(()=>{});
    return ()=>{active=false;animation?.stop();};
  },[drift]);
  const w=Math.max(width,1), h=Math.max(height,1);
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Animated.View style={{position:'absolute',top:-60,left:-60,width:w+120,height:h+120,transform:[
      {translateX:drift.interpolate({inputRange:[0,1],outputRange:[-12,18]})},
      {translateY:drift.interpolate({inputRange:[0,1],outputRange:[-8,12]})},
    ]}}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${w+120} ${h+120}`}>
        <Defs>
          <RadialGradient id="snagMintGlow" gradientUnits="userSpaceOnUse" cx={(w+120)*0.25} cy={(h+120)*0.4} r={Math.max(w*0.48,180)}>
            <Stop offset="0" stopColor="#B1EDE8" stopOpacity={isDark?0.16:0.14}/>
            <Stop offset="1" stopColor="#B1EDE8" stopOpacity={0}/>
          </RadialGradient>
          <RadialGradient id="snagCoralGlow" gradientUnits="userSpaceOnUse" cx={(w+120)*0.88} cy={(h+120)*0.62} r={Math.max(w*0.42,160)}>
            <Stop offset="0" stopColor="#FF6978" stopOpacity={isDark?0.13:0.11}/>
            <Stop offset="1" stopColor="#FF6978" stopOpacity={0}/>
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#snagMintGlow)"/>
        <Rect width="100%" height="100%" fill="url(#snagCoralGlow)"/>
      </Svg>
    </Animated.View>
    <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <Defs>
        <Pattern id="snagDots" width="26" height="26" patternUnits="userSpaceOnUse">
          <Circle cx="13" cy="13" r="1.6" fill="#B1EDE8" fillOpacity={0.18}/>
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#snagDots)"/>
    </Svg>
  </View>;
}
function StageDotGridBg({isDark,pointerRef,nativeGrid=false}){
  const canvasRef=React.useRef(null);
  React.useEffect(()=>{
    if(Platform.OS!=='web'||typeof document==='undefined')return;
    const canvas=canvasRef.current;
    if(!canvas)return;
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    const reduced=typeof window!=='undefined'&&window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const spacing=26;
    const baseR=1.35;
    let width=0,height=0,raf=0,start=performance.now();

    const resize=()=>{
      const rect=canvas.getBoundingClientRect();
      const dpr=Math.min(window.devicePixelRatio||1,2);
      width=Math.max(1,rect.width);
      height=Math.max(1,rect.height);
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
    };
    resize();

    const draw=(now)=>{
      const t=(now-start)*0.001;
      ctx.clearRect(0,0,width,height);

      // Subtle drifting React Bits–style aurora glow (SNAG mint + coral only)
      const ax=width*(0.22+0.14*Math.sin(t*0.35));
      const ay=height*(0.28+0.18*Math.cos(t*0.28));
      const g1=ctx.createRadialGradient(ax,ay,0,ax,ay,Math.max(width*0.48,180));
      g1.addColorStop(0,isDark?'rgba(177,237,232,0.16)':'rgba(177,237,232,0.14)');
      g1.addColorStop(1,'rgba(177,237,232,0)');
      ctx.fillStyle=g1;
      ctx.fillRect(0,0,width,height);

      const bx=width*(0.80+0.12*Math.cos(t*0.31));
      const by=height*(0.62+0.20*Math.sin(t*0.26));
      const g2=ctx.createRadialGradient(bx,by,0,bx,by,Math.max(width*0.42,160));
      g2.addColorStop(0,isDark?'rgba(255,105,120,0.13)':'rgba(255,105,120,0.11)');
      g2.addColorStop(1,'rgba(255,105,120,0)');
      ctx.fillStyle=g2;
      ctx.fillRect(0,0,width,height);

      // Interactive React Bits–style DotGrid wave + cursor proximity
      const p=pointerRef?.current;
      const hasPtr=p&&p.active;
      const offsetX=((width%spacing)||spacing)/2;
      const offsetY=((height%spacing)||spacing)/2;
      for(let y=offsetY;y<height;y+=spacing){
        for(let x=offsetX;x<width;x+=spacing){
          const wave=0.5+0.5*Math.sin(x*0.022+y*0.018-t*1.25);
          let prox=0;
          let dx=0,dy=0;
          if(hasPtr){
            const vx=x-p.x,vy=y-p.y;
            const dist=Math.hypot(vx,vy);
            if(dist<105){
              prox=1-dist/105;
              const push=prox*prox*3.5;
              const inv=dist>0.01?1/dist:0;
              dx=vx*inv*push;
              dy=vy*inv*push;
            }
          }
          const r=baseR+wave*0.55+prox*1.9;
          if(prox>0.08){
            const useCoral=Math.sin(x*0.05+y*0.04)>0.35;
            ctx.fillStyle=useCoral
              ?`rgba(255,105,120,${(0.32+prox*0.62).toFixed(3)})`
              :`rgba(177,237,232,${(0.32+prox*0.62).toFixed(3)})`;
          }else{
            const a=0.09+wave*0.16;
            ctx.fillStyle=`rgba(177,237,232,${a.toFixed(3)})`;
          }
          ctx.beginPath();
          ctx.arc(x+dx,y+dy,r,0,Math.PI*2);
          ctx.fill();
        }
      }

      if(!reduced)raf=requestAnimationFrame(draw);
    };

    raf=requestAnimationFrame(draw);
    let ro=null;
    if(typeof ResizeObserver!=='undefined'){
      ro=new ResizeObserver(resize);
      ro.observe(canvas);
    }else{
      window.addEventListener('resize',resize);
    }
    return ()=>{
      if(raf)cancelAnimationFrame(raf);
      if(ro)ro.disconnect();
      else window.removeEventListener('resize',resize);
    };
  },[isDark,pointerRef]);

  if(Platform.OS!=='web')return nativeGrid?<NativeStageDotGrid isDark={isDark}/>:<SnagThreadArt wide={false} subtle/>;
  return React.createElement('canvas',{
    ref:canvasRef,
    'aria-hidden':'true',
    style:{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',display:'block'},
  });
}

function PageStage({chrome,eyebrow,title,accent,subtitle,backLabel,onBack,extra,compact}){
  const {t}=useTheme();
  const {anim,kind}=React.useContext(TransitionContext);
  const initial=(chrome?.user?.name||'S').slice(0,1).toUpperCase();
  const pointerRef=React.useRef({x:0,y:0,active:false});
  const stageRef=React.useRef(null);
  const webPointer=Platform.OS==='web'?{
    onMouseMove:e=>{
      const rect=stageRef.current?.getBoundingClientRect?.();
      if(!rect)return;
      const cx=e.nativeEvent?.clientX??e.clientX;
      const cy=e.nativeEvent?.clientY??e.clientY;
      pointerRef.current={x:cx-rect.left,y:cy-rect.top,active:true};
    },
    onMouseLeave:()=>{pointerRef.current.active=false;},
  }:null;
  return <View ref={stageRef} {...webPointer} style={[s.stage,compact&&s.stageCompact,{paddingHorizontal:chrome?.pad??20,backgroundColor:t.stage,borderBottomWidth:t.isDark?1:0,borderBottomColor:t.stageBorder}]}>
    <StageDotGridBg isDark={t.isDark} pointerRef={pointerRef}/>
    <View style={s.stageInner}>
      <View style={s.stageTopBar}>
        <TapScale accessibilityRole="button" accessibilityLabel="SNAG home" onPress={()=>chrome?.go('home')} scaleTo={0.94} style={s.brand}>
          <BrandLockup height={28} inkColor={t.stageText} markColor={t.coral}/>
        </TapScale>
        {chrome?.user&&<PressableHard accessibilityRole="button" accessibilityLabel="Open profile and settings" onPress={()=>chrome.go('profile')} style={s.avatarWrap} shadowStyle={[s.avatarShadow,{backgroundColor:t.coral}]} innerStyle={[s.avatar,{backgroundColor:t.mint,borderColor:t.stageText}]} depth={1.5}>
          <Txt style={[s.avatarText,{color:t.mintText}]}>{initial}</Txt>
        </PressableHard>}
      </View>
      <Animated.View style={motionStyle(kind,anim,'header')}>
        {backLabel&&<TapScale onPress={onBack} accessibilityRole="button" scaleTo={0.94} style={s.stageBack}><Txt style={[s.stageBackText,{color:t.mint}]}>‹  {backLabel}</Txt></TapScale>}
        {extra}
        {!extra&&<View style={s.stageCopy}>
          {!!eyebrow&&<Txt style={[s.heroKicker,{color:t.stageKicker}]}>{eyebrow}</Txt>}
          <Txt style={[s.stageTitle,{color:t.stageText}]}>{title}{accent?<><Txt style={[s.stageTitle,{color:t.stageText}]}> </Txt><Txt style={[s.stageTitle,{color:t.mint}]}>{accent}</Txt></>:null}<Txt style={[s.stageTitle,{color:t.coral}]}>.</Txt></Txt>
          {!!subtitle&&<Txt style={[s.stageSub,{color:t.stageSub}]}>{subtitle}</Txt>}
        </View>}
      </Animated.View>
    </View>
  </View>;
}
function Section({title,action,onAction}){const {t}=useTheme();return <View style={s.sectionRow}><Txt style={[s.h2,{color:t.ink}]}>{title}</Txt>{action&&<TapScale onPress={onAction} accessibilityRole="button" scaleTo={0.93}><Txt style={[s.textButton,{color:t.textBtn}]}>{action}</Txt></TapScale>}</View>}
function Primary({children,onPress,style,arrow=false,disabled=false,busy=false}){
  const {t}=useTheme();
  return <PressableHard accessibilityRole="button" disabled={disabled||busy} onPress={onPress} style={[s.tCtaWrap,{marginRight:4,marginBottom:4},style]} shadowStyle={[s.tCtaShadow,{backgroundColor:t.coralShadow}]} innerStyle={[s.tCta,{backgroundColor:t.coral,borderColor:t.isDark?'#09101B':C.ink}]} depth={2.5}>
    {busy&&<SpinDot color={t.coralText} size={14}/>}
    <Txt style={[s.tCtaText,{color:t.coralText}]}>{children}</Txt>
    {arrow&&!busy&&<Txt style={[s.tCtaArrow,{color:t.coralText}]}>→</Txt>}
  </PressableHard>;
}
function Card({children,style}){return <HardCard hoverable shadow={3} radius={16} border={1.75} style={[s.card,style]}>{children}</HardCard>}
function Home({snags,go,open,user,chrome}){
  const {t}=useTheme();
  const now=Date.now();
  const thisWeek=snags.filter(item=>!item.createdAt||now-Date.parse(item.createdAt)<=7*86400000);
  const counts={};thisWeek.forEach(item=>counts[item.category]=(counts[item.category]||0)+1);
  const top=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
  const total=thisWeek.reduce((sum,item)=>sum+item.minutes,0);
  const avg=thisWeek.length?Math.round(total/thisWeek.length):0;
  const topMinutes=top?thisWeek.filter(item=>item.category===top[0]).reduce((sum,item)=>sum+item.minutes,0):0;
  const first=(user?.name||'there').split(' ')[0];
  const hour=new Date().getHours();
  const greeting=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening';
  const note=top
    ? `${top[0]} tripped you up ${top[1]} ${top[1]===1?'time':'times'} this week. One small fix could help.`
    : snags.length
      ? 'Smooth sailing this week — nothing got in your way.'
      : 'Whenever something trips you up, drop a quick note here.';
  return <View style={[s.pageWrap,{backgroundColor:t.paper}]}>
    <PageStage chrome={chrome} eyebrow="This week" title={`${greeting},`} accent={first} subtitle="Let’s untangle what slows you down."/>
    <PageBody pad={chrome.pad}>
      <Reveal delay={40} y={16} style={s.stageOverlap}>
        <HardCard hoverable bg={t.card} borderColor={t.cardBorder} shadow={5} shadowColor={t.shadow} radius={22} border={2} style={s.heroSummary}>
          <View style={s.heroMetricsRow}>
            <View style={s.heroMetricCol}>
              <View style={s.heroLabelRow}>
                <View style={[s.heroMiniPill,{backgroundColor:t.mint,borderColor:t.isDark?'#09101B':C.ink}]}><Txt style={[s.heroMiniPillText,{color:t.mintText}]}>◷</Txt></View>
                <Txt style={[s.heroMetricLabel,{color:t.muted}]}>Time sidetracked</Txt>
              </View>
              <NumberPop value={minsLabel(total)} style={[s.heroMetricValue,{color:t.ink}]}/>
              <Txt style={[s.heroMetricMeta,{color:t.muted}]}>Past 7 days</Txt>
            </View>
            <View style={[s.heroVertRule,{backgroundColor:t.divider}]}/>
            <View style={s.heroMetricCol}>
              <View style={s.heroLabelRow}>
                <View style={[s.heroMiniPill,{backgroundColor:t.coralBg,borderColor:t.isDark?t.coral:C.ink}]}><Txt style={[s.heroMiniPillText,{color:t.isDark?t.coral:C.blue}]}>✦</Txt></View>
                <Txt style={[s.heroMetricLabel,{color:t.muted}]}>Snags noted</Txt>
              </View>
              <NumberPop value={thisWeek.length} style={[s.heroMetricValue,{color:t.ink}]}/>
              <Txt style={[s.heroMetricMeta,{color:t.muted}]}>{thisWeek.length===1?'moment this week':'moments this week'}</Txt>
            </View>
          </View>
          <View style={[s.heroNoteStrip,{backgroundColor:t.cardAlt,borderColor:t.divider}]}>
            <View style={[s.heroNoteDot,{backgroundColor:top?t.coral:(t.isDark?t.mint:C.mintInk)}]}/>
            <Txt numberOfLines={2} style={[s.heroNoteText,{color:t.ink}]}>{note}</Txt>
          </View>
        </HardCard>
      </Reveal>

      <Reveal delay={100} y={12}>
        <Primary onPress={()=>go('quick')} arrow style={{marginTop:14}}>＋  Catch a snag</Primary>
      </Reveal>

      <Reveal delay={160} y={14}>
        <View style={s.miniBentoRow}>
          <Pressable onPress={()=>{haptic('tap');go('insights');}} accessibilityRole="button" style={[{flex:1,minWidth:0},WEB_POINTER]}>
            <HardCard hoverable shadow={3} radius={16} border={1.75} outerStyle={{flex:1}} style={s.miniBentoCard}>
              <Txt style={[s.miniBentoLabel,{color:t.muted}]}>Biggest culprit</Txt>
              <View>
                <Txt numberOfLines={1} style={[s.miniBentoValue,{color:t.ink}]}>{top?top[0]:'—'}</Txt>
                <Txt numberOfLines={1} style={[s.miniBentoMeta,{color:t.muted}]}>{top?`${top[1]}× · ${minsLabel(topMinutes)}`:'No pattern yet'}</Txt>
              </View>
            </HardCard>
          </Pressable>
          <Pressable onPress={()=>{haptic('tap');go('insights');}} accessibilityRole="button" style={[{flex:1,minWidth:0},WEB_POINTER]}>
            <HardCard hoverable shadow={3} radius={16} border={1.75} outerStyle={{flex:1}} style={s.miniBentoCard}>
              <Txt style={[s.miniBentoLabel,{color:t.muted}]}>Usual pause</Txt>
              <View>
                <Txt numberOfLines={1} style={[s.miniBentoValue,{color:t.ink}]}>{thisWeek.length?minsLabel(avg):'—'}</Txt>
                <Txt numberOfLines={1} style={[s.miniBentoMeta,{color:t.muted}]}>{thisWeek.length?'Per snag':'Add a log to see'}</Txt>
              </View>
            </HardCard>
          </Pressable>
        </View>
      </Reveal>

      <Reveal delay={220} y={12}>
        <Section title="Latest notes" action={snags.length?'See all →':undefined} onAction={()=>go('history')}/>
        {snags.length
          ? <View style={s.stack}>{snags.slice(0,3).map((item,idx)=><Reveal key={item.id} delay={250+idx*50} y={10}><SnagRow item={item} onPress={()=>{open(item);go('detail')}} /></Reveal>)}</View>
          : <Empty title="Nothing logged yet" text="Whenever something slows you down, note it here in a few seconds."/>}
      </Reveal>
    </PageBody>
  </View>;
}
function SparkBadge({t}){
  return <View style={[s.spark,{backgroundColor:'#FFFFFF',borderColor:t.mintText}]}><Txt style={{color:t.mintText,fontSize:19,fontWeight:'900'}}>✳</Txt></View>;
}
function CategoryMark({category}){const {t}=useTheme();const meta=categoryIcon(category);return <View style={[s.blockIcon,{backgroundColor:t.isDark?t.cardAlt:meta.bg,borderColor:t.cardBorder}]}><Txt style={[s.blockIconText,{color:t.isDark?t.mint:meta.color}]}>{meta.icon}</Txt></View>}
function SnagRow({item,onPress}){const {t}=useTheme();return <PressableHard accessibilityRole="button" accessibilityLabel={`Open snag ${item.task}, ${item.category}, ${minsLabel(item.minutes)} lost`} onPress={onPress} style={s.snagOuter} shadowStyle={[s.snagShadow,{backgroundColor:t.shadow}]} innerStyle={[s.snagRow,{backgroundColor:t.card,borderColor:t.cardBorder}]} depth={2}><CategoryMark category={item.category}/><View style={{flex:1,minWidth:0}}><Txt numberOfLines={1} style={[s.cardTitle,{color:t.ink}]}>{item.task}</Txt><Txt style={[s.meta,{color:t.muted}]}>{item.category} · {item.date}</Txt></View><Txt style={[s.lost,{color:t.ink,backgroundColor:t.badgeBg,borderColor:t.cardBorder}]}>{minsLabel(item.minutes)}</Txt></PressableHard>}
function InputGlyph({kind,color,size=17}){
  if(kind==='task') return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" stroke={color} strokeWidth="2.1" strokeLinejoin="round"/>
    <Path d="M13.5 6.5l4 4" stroke={color} strokeWidth="2.1" strokeLinecap="round"/>
  </Svg>;
  if(kind==='blocker') return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M13 2.5L4.5 13H11l-1 8.5L19.5 10.5H13V2.5Z" stroke={color} strokeWidth="2.1" strokeLinejoin="round"/>
  </Svg>;
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3.5 12V4.5A1 1 0 0 1 4.5 3.5H12l8.5 8.5-8.5 8.5L3.5 12Z" stroke={color} strokeWidth="2.1" strokeLinejoin="round"/>
    <Circle cx="8.2" cy="8.2" r="1.4" fill={color}/>
  </Svg>;
}

function SnagInput({icon,focused,multiline=false,value,onChangeText,onFocus,onBlur,placeholder,accessibilityLabel,maxLength,returnKeyType}){
  const {t}=useTheme();
  const focusAnim=React.useRef(new Animated.Value(focused?1:0)).current;
  React.useEffect(()=>{
    Animated.timing(focusAnim,{toValue:focused?1:0,duration:160,easing:easeOut,useNativeDriver:USE_NATIVE}).start();
  },[focused,focusAnim]);
  const webReset=Platform.OS==='web'?{outlineStyle:'none'}:null;
  const hasText=Boolean(value&&value.length);
  const stroke=focused?t.inputFocus:(hasText?(t.isDark?'#4E6E96':'#95A0A9'):t.inputBorder);
  const railBg=focused?t.coral:(hasText?(t.isDark?'#1F3552':t.mint):t.inputIconBg);
  const railIcon=focused?t.coralText:(hasText?(t.isDark?t.mint:t.mintText):t.muted);
  const lift=focusAnim.interpolate({inputRange:[0,1],outputRange:[0,-1.5]});
  const shadowOpacity=focusAnim.interpolate({inputRange:[0,1],outputRange:[0,1]});
  const shadowColor=t.isDark?t.mint:t.ink;
  return <View style={s.snagInputOuter}>
    <Animated.View pointerEvents="none" style={[s.snagInputShadow,{backgroundColor:shadowColor,opacity:shadowOpacity}]}/>
    <Animated.View style={[s.snagInputBox,{backgroundColor:focused?t.card:(hasText?t.card:t.cardAlt),borderColor:stroke,transform:[{translateX:lift},{translateY:lift}]}]}>
      <View style={[s.snagInputRail,multiline&&s.snagInputRailTop,{backgroundColor:railBg,borderRightColor:stroke}]}>
        <InputGlyph kind={icon} color={railIcon} size={17}/>
      </View>
      <TextInput
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        onBlur={onBlur}
        placeholder={placeholder}
        placeholderTextColor={t.placeholder}
        maxLength={maxLength}
        returnKeyType={returnKeyType}
        multiline={multiline}
        textAlignVertical={multiline?'top':'center'}
        style={[s.snagInputField,{color:t.ink},multiline&&s.snagInputMultiline,webReset]}
      />
    </Animated.View>
  </View>;
}

function Quick({form,setForm,save,editing,chrome}){
  const {t}=useTheme();
  const patch=(key,value)=>setForm(x=>({...x,[key]:value}));
  const [focused,setFocused]=useState('');
  const showCount=(key,max)=>focused===key||form[key].length>0?`${form[key].length}/${max}`:undefined;
  return <View style={[s.pageWrap,{backgroundColor:t.paper}]}>
    <PageStage chrome={chrome} eyebrow={editing?'Update your note':'Take a breath, jot it down'} title={editing?'Edit':'What got in'} accent={editing?'note':'the way'} subtitle="Keep it short — future you will thank you."/>
    <PageBody pad={chrome.pad}>
      <Reveal delay={40} y={18}>
      <HardCard shadow={5} radius={22} overflow="hidden" outerStyle={s.stageOverlap} style={s.formCard}>
        <Field label="What were you trying to do?" count={showCount('task',120)}>
          <SnagInput icon="task" focused={focused==='task'} accessibilityLabel="What were you trying to do?" value={form.task} onChangeText={v=>patch('task',v)} onFocus={()=>setFocused('task')} onBlur={()=>setFocused('')} placeholder="e.g. Clean up duplicate rows in Pandas" maxLength={120} returnKeyType="next" />
        </Field>
        <Field label="What got in the way?" count={showCount('blocker',180)}>
          <SnagInput icon="blocker" focused={focused==='blocker'} multiline accessibilityLabel="What got in the way?" value={form.blocker} onChangeText={v=>patch('blocker',v)} onFocus={()=>setFocused('blocker')} onBlur={()=>setFocused('')} placeholder="e.g. The merge keys were unclear" maxLength={180} />
        </Field>
        <Field label="About how long did it take?"><View style={s.timeOptions}>{[5,15,30,60].map(n=>{const sel=form.minutes===n;return <TapScale key={n} accessibilityRole="radio" accessibilityState={{selected:sel}} onPress={()=>patch('minutes',n)} activeBounce={sel} watch={sel} scaleTo={0.92} style={[s.timeOption,{backgroundColor:sel?t.mint:t.chipBg,borderColor:sel?(t.isDark?t.mint:C.ink):t.chipBorder}]}><Txt style={[s.timeText,{color:sel?t.mintText:t.chipText},sel&&{fontWeight:'900'}]}>{n===60?'1 hour':`${n} min`}</Txt></TapScale>;})}</View></Field>
        <Field label="What kind of snag was it?"><View style={s.chipWrap}>{categories.map(c=>{const sel=form.category===c;return <TapScale key={c} accessibilityRole="button" accessibilityState={{selected:sel}} onPress={()=>patch('category',c)} activeBounce={sel} watch={sel} scaleTo={0.93} style={[s.categoryChip,{backgroundColor:sel?t.mint:t.chipBg,borderColor:sel?(t.isDark?t.mint:C.ink):t.chipBorder}]}><Txt style={[s.categoryText,{color:sel?t.mintText:t.chipText},sel&&{fontWeight:'900'}]}>{c}</Txt></TapScale>;})}</View></Field>
        <Field label="What project was this for?" hint="optional" count={showCount('project',80)}>
          <SnagInput icon="project" focused={focused==='project'} accessibilityLabel="What project was this for, optional" value={form.project} onChangeText={v=>patch('project',v)} onFocus={()=>setFocused('project')} onBlur={()=>setFocused('')} placeholder="e.g. Retention analysis" maxLength={80} />
        </Field>
        <TicketTear inset={18}/>
        <Primary onPress={save} arrow>{editing?'Save changes':'Save this snag'}</Primary>
        <Txt style={[s.formFoot,{color:t.muted}]}>Just the first two are enough — keep it simple.</Txt>
      </HardCard>
      </Reveal>
    </PageBody>
  </View>;
}
function Field({label,hint,count,children}){const {t}=useTheme();return <View style={s.field}><View style={s.labelRow}><Txt style={[s.label,{color:t.ink,marginBottom:0}]}>{label}{hint&&<Txt style={[s.hint,{color:t.muted}]}>  {hint}</Txt>}</Txt>{!!count&&<Txt style={[s.fieldCount,{color:t.muted}]}>{count}</Txt>}</View>{children}</View>}
function History({snags,go,filter,setFilter,query,setQuery,open,chrome}){
  const {t}=useTheme();
  const cats=['All',...categories];
  const webReset=Platform.OS==='web'?{outlineStyle:'none'}:null;
  const data=useMemo(()=>snags.filter(x=>(filter==='All'||x.category===filter)&&`${x.task} ${x.blocker} ${x.project||''} ${x.category}`.toLowerCase().includes(query.toLowerCase())),[snags,filter,query]);
  return <View style={[s.pageWrap,{backgroundColor:t.paper}]}>
    <PageStage chrome={chrome} eyebrow="Looking back" title="Snag" accent="history" subtitle="Everything you paused for and moved past."/>
    <PageBody pad={chrome.pad}>
      <Reveal delay={40} y={16}>
        <HardCard shadow={4} radius={16} border={2} outerStyle={s.stageOverlap} style={s.searchCard}>
          <View style={[s.searchIcon,{backgroundColor:t.inputIconBg,borderRightColor:t.inputIconBorder}]}><Txt style={{fontSize:18,fontWeight:'800',color:t.ink}}>⌕</Txt></View>
          <TextInput accessibilityLabel="Find a note or project" value={query} onChangeText={setQuery} placeholder="Find a note or project…" placeholderTextColor={t.placeholder} style={[s.searchInput,{color:t.ink},webReset]}/>
        </HardCard>
      </Reveal>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>{cats.map(c=>{const sel=filter===c;return <TapScale key={c} onPress={()=>setFilter(c)} accessibilityRole="button" accessibilityState={{selected:sel}} activeBounce={sel} watch={sel} scaleTo={0.93} style={[s.filter,{backgroundColor:sel?t.navActiveBg:t.chipBg,borderColor:sel?t.navActiveBg:t.chipBorder}]}><Txt style={[s.filterText,{color:sel?t.navActiveIcon:t.chipText},sel&&{fontWeight:'800'}]}>{c}</Txt></TapScale>;})}</ScrollView>
      <Section title={`Notes · ${data.length}`}/>
      <View style={s.stack}>{data.map((x,idx)=><Reveal key={`${filter}-${x.id}`} delay={Math.min(idx*45,280)} y={12}><SnagRow item={x} onPress={()=>{open(x);go('detail')}}/></Reveal>)}</View>
      {!data.length&&<Reveal delay={60} y={10}><Empty title="Nothing matched that" text="Try a different word or category."/></Reveal>}
    </PageBody>
  </View>;
}
function Detail({item,back,edit,chrome}){
  const {t}=useTheme();
  return <View style={[s.pageWrap,{backgroundColor:t.paper}]}>
    <PageStage chrome={chrome} backLabel="Back to history" onBack={back} eyebrow={`${item.date} · ${item.project||'No project'}`} title={item.task}/>
    <PageBody pad={chrome.pad}>
      <Reveal delay={40} y={18}>
        <HardCard shadow={5} radius={22} overflow="hidden" outerStyle={s.stageOverlap} style={s.detailPanel}>
          <View style={[s.detailTag,{backgroundColor:t.mint,borderColor:t.isDark?'#09101B':C.ink}]}><Txt style={[s.detailTagText,{color:t.mintText}]}>{item.category}</Txt></View>
          <Txt style={[s.detailKicker,{color:t.muted}]}>What got in the way</Txt>
          <Txt style={[s.detailBody,{color:t.ink}]}>{item.blocker}</Txt>
          <TicketTear inset={18}/>
          <View style={[s.detailTime,{backgroundColor:t.cardAlt,borderColor:t.cardBorder}]}><Txt style={[s.detailTimeLabel,{color:t.muted}]}>Time sidetracked</Txt><Txt style={[s.detailTimeVal,{color:t.ink}]}>{minsLabel(item.minutes)}</Txt></View>
        </HardCard>
      </Reveal>
      <Reveal delay={130} y={14}>
        <Primary onPress={edit} arrow style={{marginTop:18}}>Edit this note</Primary>
      </Reveal>
    </PageBody>
  </View>;
}
function Insights({snags,go,compact,chrome}){
  const {t}=useTheme();
  const count={};snags.forEach(x=>count[x.category]=(count[x.category]||0)+1);
  const ranked=Object.entries(count).sort((a,b)=>b[1]-a[1]);const maxCount=ranked[0]?.[1]||0;const leaders=ranked.filter(x=>x[1]===maxCount);
  const top=leaders.length>1?[`${leaders.length} tied`,maxCount]:ranked[0]||['No snags yet',0];
  const topLabel=leaders.length>1?`Top categories: ${leaders.map(x=>x[0]).join(' + ')} · ${maxCount} each`:maxCount?`Most common category · ${maxCount} ${maxCount===1?'snag':'snags'}`:'Log a snag to reveal patterns';
  const startOfWeek=offset=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7)-offset*7);return d.getTime();};
  const weekTotals=[4,3,2,1,0].map(offset=>{const start=startOfWeek(offset),end=start+7*86400000;return snags.filter(x=>x.createdAt&&Date.parse(x.createdAt)>=start&&Date.parse(x.createdAt)<end).reduce((sum,x)=>sum+x.minutes,0);});
  const total=weekTotals[4],previous=weekTotals[3],change=previous?Math.round((previous-total)/previous*100):null,maxBar=Math.max(1,...weekTotals);
  const bar=weekTotals.map(value=>value?Math.max(11,Math.round(value/maxBar*86)):5);
  const labels=['4 wks ago','3 wks','2 wks','Last wk','This wk'];
  return <View style={[s.pageWrap,{backgroundColor:t.paper}]}>
    <PageStage chrome={chrome} eyebrow="Your week at a glance" title="Your" accent="insights" subtitle="Small patterns that help your days feel lighter."/>
    <PageBody pad={chrome.pad}>
      <Reveal delay={40} y={18}>
        <View style={[s.statGrid,compact&&{flexDirection:'column'},s.stageOverlap]}>
          <Stat compact={compact} icon="◉" tint={t.coralBg} iconColor={t.isDark?t.coral:C.ink} value={top[0]} label={topLabel}/>
          <Stat compact={compact} icon="◷" tint={t.mint} iconColor={t.mintText} value={minsLabel(total)} label="Sidetracked this week"/>
        </View>
      </Reveal>
      <Reveal delay={120} y={16}>
        <HardCard shadow={4} radius={20} outerStyle={{marginTop:16}} style={s.cardPad}>
          <View style={s.chartHead}><View><Txt style={[s.cardTitle,{color:t.ink}]}>How your weeks compare</Txt><Txt style={[s.meta,{color:t.muted}]}>{change===null?(total?'First week with notes':'Add a couple of logs to see the trend'):change>=0?`Down ${change}% from last week`:`Up ${Math.abs(change)}% from last week`}</Txt></View>{change!==null&&<Txt style={[s.goodTrend,{color:t.mintText,backgroundColor:t.mint,borderColor:t.isDark?'#09101B':C.ink}]}>{change>=0?'↓':'↑'} {Math.abs(change)}%</Txt>}</View>
          {snags.length?<><View style={s.chart}>{bar.map((h,i)=><AnimatedBar key={i} percent={h} delay={160+i*75} color={i===4?t.coral:t.mint} borderColor={t.isDark?'#09101B':C.ink}/>)}</View><View style={s.barLabels}>{labels.map(x=><Txt key={x} style={[s.barLabel,{color:t.muted}]}>{x}</Txt>)}</View></>:<Txt style={[s.meta,{marginTop:14,color:t.muted}]}>Your weekly chart will grow as you log snags.</Txt>}
        </HardCard>
      </Reveal>
      <Reveal delay={200} y={14}>
        <HardCard bg={t.mint} borderColor={t.isDark?'#09101B':C.ink} shadow={4} shadowColor={t.mintShadow} radius={20} outerStyle={{marginTop:16}} style={s.nextStep}>
          <Txt style={[s.nextKicker,{color:t.mintText}]}>A small next step</Txt>
          <Txt style={[s.nextText,{color:t.mintBody}]}>{top[0]==='Environment'?'Save a Python environment template with your usual Pandas and Jupyter versions. It could prevent another setup snag.':snags.length?'Keep one small fix for your most common blocker where you can find it next time.':'Once you have a few logs, SNAG will suggest a small next step based on the patterns it sees.'}</Txt>
          {snags.length>0&&<TapScale onPress={()=>go('library')} scaleTo={0.95} style={{alignSelf:'flex-start'}}><Txt style={[s.textButton,{color:C.blue}]}>Explore fixes →</Txt></TapScale>}
        </HardCard>
      </Reveal>
      <Reveal delay={260} y={14}>
        <Section title="What’s showing up"/>
        <View style={s.stack}>{Object.entries(count).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([c,n],idx)=><Reveal key={c} delay={290+idx*55} y={10}><Card style={s.blocker}><CategoryMark category={c}/><View style={{flex:1}}><Txt style={[s.cardTitle,{color:t.ink}]}>{c}</Txt><Txt style={[s.meta,{color:t.muted}]}>{n} {n===1?'snag':'snags'} in your log</Txt></View><Txt style={[s.lost,{color:t.ink,backgroundColor:t.badgeBg,borderColor:t.cardBorder}]}>{snags.length?Math.round(100*n/snags.length):0}%</Txt></Card></Reveal>)}</View>
        {!snags.length&&<Empty title="No patterns yet" text="Keep logging the snags that interrupt your work."/>}
      </Reveal>
    </PageBody>
  </View>;
}
function Stat({icon,value,label,tint,iconColor,compact=false}){const {t}=useTheme();return <HardCard hoverable shadow={4} radius={18} outerStyle={compact?undefined:{flex:1,minWidth:0}} style={s.stat}><View style={[s.statIconBox,{backgroundColor:tint??t.mint,borderColor:t.isDark?'#09101B':C.ink}]}><Txt style={[s.statIcon,{color:iconColor??t.mintText}]}>{icon}</Txt></View><View><Txt numberOfLines={2} style={[s.statValue,{color:t.ink}]}>{value}</Txt><Txt style={[s.statLabel,{color:t.muted}]}>{label}</Txt></View></HardCard>}
function Library({fixes,setFixes,notify,chrome}){
  const {t}=useTheme();
  const change=(id,state)=>{setFixes(old=>{const next={...old};if(next[id]===state)delete next[id];else next[id]=state;return next});notify(state==='saved'?'Saved for next time.':'Nice one — marked as tried.');};
  return <View style={[s.pageWrap,{backgroundColor:t.paper}]}>
    <PageStage chrome={chrome} eyebrow="Little ideas worth trying" title="Fix" accent="library" subtitle="Tiny habits that keep tomorrow smoother."/>
    <PageBody pad={chrome.pad}>
      <View style={[s.stack,s.stageOverlap]}>
        {fixIdeas.map((f,idx)=><Reveal key={f.id} delay={40+idx*70} y={16}><HardCard hoverable shadow={4} radius={18} border={2} style={s.fixCard}>
          <View style={s.fixTop}><View style={[s.fixSymbol,{backgroundColor:t.mint,borderColor:t.isDark?'#09101B':C.ink}]}><Txt style={{color:t.mintText,fontSize:20,fontWeight:'800'}}>{f.icon}</Txt></View><View style={{flex:1}}><Txt style={[s.cardTitle,{color:t.ink}]}>{f.title}</Txt><Txt style={[s.fixDesc,{color:t.muted}]}>{f.desc}</Txt></View></View>
          <View style={s.fixActions}>
            <TapScale accessibilityRole="button" accessibilityState={{selected:fixes[f.id]==='saved'}} onPress={()=>change(f.id,'saved')} activeBounce={fixes[f.id]==='saved'} watch={fixes[f.id]==='saved'} scaleTo={0.93} style={[s.secondary,{borderColor:t.cardBorder,backgroundColor:fixes[f.id]==='saved'?t.mint:t.cardAlt}]}><Txt style={[s.secondaryText,{color:fixes[f.id]==='saved'?t.mintText:t.ink}]}>{fixes[f.id]==='saved'?'✓ Saved':'＋ Save fix'}</Txt></TapScale>
            <TapScale accessibilityRole="button" accessibilityState={{selected:fixes[f.id]==='tried'}} onPress={()=>change(f.id,'tried')} activeBounce={fixes[f.id]==='tried'} watch={fixes[f.id]==='tried'} scaleTo={0.93} style={[s.secondary,{borderColor:t.cardBorder,backgroundColor:fixes[f.id]==='tried'?t.coral:t.cardAlt}]}><Txt style={[s.secondaryText,{color:fixes[f.id]==='tried'?t.coralText:t.ink}]}>{fixes[f.id]==='tried'?'✓ Tried':'Mark tried'}</Txt></TapScale>
          </View>
        </HardCard></Reveal>)}
      </View>
      <Reveal delay={260} y={14}>
        <Section title="Your saved fixes"/>
        <HardCard bg={t.darkCard} borderColor={t.darkCardBorder} shadow={5} shadowColor={t.darkCardShadow} shadowBorder={t.darkCardShadowBorder} radius={18} style={s.savedSummary}>
          <View style={s.savedPill}><NumberPop value={Object.values(fixes).filter(x=>x==='saved').length} style={[s.savedNum,{color:t.mint}]}/><Txt style={[s.savedLbl,{color:t.darkCardSub}]}>saved</Txt></View>
          <View style={s.savedDivider}/>
          <View style={s.savedPill}><NumberPop value={Object.values(fixes).filter(x=>x==='tried').length} style={[s.savedNum,{color:t.coral}]}/><Txt style={[s.savedLbl,{color:t.darkCardSub}]}>tried</Txt></View>
          <Txt style={[s.savedNote,{color:t.darkCardSub}]}>Right here whenever you need a shortcut.</Txt>
        </HardCard>
      </Reveal>
    </PageBody>
  </View>;
}
function SnagThreadArt({wide,subtle}){
  const dots=[];
  const cols=wide?9:8,rows=wide?7:5,step=wide?54:54;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)dots.push(<Circle key={`${r}-${c}`} cx={20+c*step} cy={22+r*step} r="1.5" fill="#B1EDE8" opacity={subtle?'0.1':'0.14'}/>);
  return <Svg pointerEvents="none" style={StyleSheet.absoluteFill} viewBox={wide?'0 0 480 380':'0 0 420 260'} preserveAspectRatio="xMidYMid slice">
    {dots}
    {!subtle&&<>
      <Path d={wide?'M-10 300 C 90 300, 120 185, 185 215 C 235 238, 155 288, 200 252 C 255 208, 340 208, 495 208':'M-10 232 C 70 232, 92 184, 148 204 C 190 219, 152 260, 202 236 C 262 206, 340 212, 435 212'} stroke="rgba(255,105,120,0.34)" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
      <Path d={wide?'M198 252 C 255 208, 340 208, 495 208':'M202 236 C 262 206, 340 212, 435 212'} stroke="rgba(177,237,232,0.48)" strokeWidth="2.2" strokeDasharray="6 7" strokeLinecap="round" fill="none"/>
      <Circle cx={wide?200:202} cy={wide?252:236} r="4.5" fill={C.coral} opacity="0.85"/>
      <Circle cx={wide?372:358} cy={wide?208:211} r="4" fill={C.mint} opacity="0.85"/>
    </>}
    {subtle&&<>
      <Path d="M-10 245 C 120 245, 220 195, 435 195" stroke="rgba(177,237,232,0.2)" strokeWidth="2" strokeDasharray="6 7" strokeLinecap="round" fill="none"/>
      <Circle cx="360" cy="196" r="4" fill={C.coral} opacity="0.55"/>
    </>}
  </Svg>;
}
function BellMark({color}){
  const swing=React.useRef(new Animated.Value(0)).current;
  React.useEffect(()=>{
    const anim=Animated.loop(Animated.sequence([
      Animated.timing(swing,{toValue:1,duration:140,easing:Easing.inOut(Easing.ease),useNativeDriver:USE_NATIVE}),
      Animated.timing(swing,{toValue:-1,duration:220,easing:Easing.inOut(Easing.ease),useNativeDriver:USE_NATIVE}),
      Animated.timing(swing,{toValue:0.6,duration:180,easing:Easing.inOut(Easing.ease),useNativeDriver:USE_NATIVE}),
      Animated.timing(swing,{toValue:0,duration:160,easing:Easing.inOut(Easing.ease),useNativeDriver:USE_NATIVE}),
      Animated.delay(2200),
    ]));
    anim.start();
    return ()=>anim.stop();
  },[swing]);
  return <Animated.View style={{transform:[{rotate:swing.interpolate({inputRange:[-1,1],outputRange:['-16deg','16deg']})}]}}><Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
    <Path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/>
    <Path d="M13.73 21a2 2 0 0 1-3.46 0" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg></Animated.View>;
}
function AuthScreen({mode,setMode,otpStep,setOtpStep,otpCode,setOtpCode,devCode,resendOtp,form,setForm,error,busy,submit,isWide}){
  const {t}=useTheme();
  const isOtp=mode==='otp';
  const isOtpCode=isOtp&&otpStep==='code';
  const registering=mode==='register';
  const patch=(key,value)=>setForm(old=>({...old,[key]:value}));
  const [focused,setFocused]=useState('');
  const [showPw,setShowPw]=useState(false);
  const otpInputRef=React.useRef(null);
  const enterAnim=React.useRef(new Animated.Value(0)).current;
  const useNative=Platform.OS!=='web';
  React.useEffect(()=>{
    Animated.timing(enterAnim,{toValue:1,duration:520,easing:Easing.out(Easing.cubic),useNativeDriver:useNative}).start();
  },[enterAnim,useNative]);
  React.useEffect(()=>{
    if(isOtpCode){setTimeout(()=>otpInputRef.current?.focus(),160);}
  },[isOtpCode]);
  const ticketStyle={opacity:enterAnim,transform:[{translateY:enterAnim.interpolate({inputRange:[0,1],outputRange:[22,0]})}]};
  const inputWebReset=Platform.OS==='web'?{outlineStyle:'none'}:null;

  const renderTicket=()=><View style={[s.authSheet,s.authSheetCentered,isWide&&s.authSheetWide,{backgroundColor:t.paper}]}>
    <Animated.View style={[s.ticketOuter,s.ticketOuterCentered,ticketStyle]}>
      <View style={[s.ticketShadow,{backgroundColor:t.shadow}]} pointerEvents="none"/>
      <View style={[s.ticketCard,{backgroundColor:t.card,borderColor:t.cardBorder}]}>
        <View style={s.ticketMetaRow}>
          <Txt style={[s.ticketStampText,{color:t.muted}]}>{isOtp?(isOtpCode?'Check your phone':'Welcome back'):(registering?'Join SNAG':'Welcome back')}</Txt>
          <View style={[s.ticketNoPill,{backgroundColor:t.mint,borderColor:t.isDark?'#09101B':C.ink}]}><Txt style={[s.ticketNoText,{color:t.mintText}]}>{isOtp?'OTP':'PRIVATE'}</Txt></View>
        </View>

        {!isOtp&&<View style={[s.modeTabs,{backgroundColor:t.cardAlt,borderColor:t.cardBorder}]} accessibilityRole="tablist">
          <TapScale accessibilityRole="tab" accessibilityState={{selected:!registering}} onPress={()=>setMode('login')} activeBounce={!registering} watch={!registering} scaleTo={0.95} style={[s.modeTab,!registering&&{backgroundColor:t.navActiveBg}]}>
            <Txt style={[s.modeTabText,{color:!registering?t.navActiveIcon:t.muted}]}>SIGN IN</Txt>
          </TapScale>
          <TapScale accessibilityRole="tab" accessibilityState={{selected:registering}} onPress={()=>setMode('register')} activeBounce={registering} watch={registering} scaleTo={0.95} style={[s.modeTab,registering&&{backgroundColor:t.navActiveBg}]}>
            <Txt style={[s.modeTabText,{color:registering?t.navActiveIcon:t.muted}]}>CREATE ACCOUNT</Txt>
          </TapScale>
        </View>}

        {isOtp&&otpStep==='email'&&<Reveal y={10} duration={260} style={s.tField}>
          <Txt style={[s.tLabel,{color:t.ink}]}>PHONE NUMBER</Txt>
          <View style={[s.tInputWrap,{backgroundColor:t.inputBg,borderColor:focused==='phone'?t.inputFocus:t.inputBorder},focused==='phone'&&{backgroundColor:t.card}]}>
            <View style={[s.tInputIcon,{backgroundColor:focused==='phone'?t.coral:t.inputIconBg,borderRightColor:focused==='phone'?(t.isDark?'#09101B':C.ink):t.inputIconBorder}]}><Txt style={[s.tInputIconText,{color:focused==='phone'?t.coralText:t.ink}]}>☎</Txt></View>
            <TextInput accessibilityLabel="Phone number" value={form.phone} onChangeText={v=>patch('phone',v)} onFocus={()=>setFocused('phone')} onBlur={()=>setFocused('')} placeholder="+91 98765 43210" placeholderTextColor={t.placeholder} style={[s.tInput,{color:t.ink},inputWebReset]} autoComplete="tel" keyboardType="phone-pad" textContentType="telephoneNumber" returnKeyType="go" onSubmitEditing={submit}/>
          </View>
        </Reveal>}

        {isOtpCode&&<Reveal y={12} duration={280} style={s.tField}>
          <View style={s.otpEmailRow}>
            <Txt numberOfLines={1} style={[s.otpEmailText,{color:t.muted}]}>{form.phone.trim()}</Txt>
            <TapScale accessibilityRole="button" scaleTo={0.92} onPress={()=>setOtpStep('email')}><Txt style={[s.otpLink,{color:t.textBtn}]}>Change</Txt></TapScale>
          </View>
          {!!devCode&&<TapScale accessibilityRole="button" scaleTo={0.94} onPress={()=>setOtpCode(devCode)} style={[s.devOtpChip,{backgroundColor:t.mint,borderColor:t.isDark?'#09101B':C.ink}]}>
            <Txt style={[s.devOtpText,{color:t.mintText}]}>Dev code: {devCode} · tap to fill</Txt>
          </TapScale>}
          <Pressable accessibilityRole="button" onPress={()=>otpInputRef.current?.focus()} style={s.otpBoxRow}>
            {[0,1,2,3,4,5].map(idx=>{
              const ch=otpCode[idx]||'';
              const active=focused==='otp'&&otpCode.length===idx;
              return <OtpDigitBox key={idx} ch={ch} active={active} t={t}/>;
            })}
            <TextInput
              ref={otpInputRef}
              accessibilityLabel="6-digit verification code"
              value={otpCode}
              onChangeText={v=>setOtpCode(v.replace(/\D/g,'').slice(0,6))}
              onFocus={()=>setFocused('otp')}
              onBlur={()=>setFocused('')}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
              returnKeyType="go"
              onSubmitEditing={submit}
              caretHidden
              style={[s.otpHiddenInput,inputWebReset]}
            />
          </Pressable>
        </Reveal>}

        {!isOtp&&registering&&<View style={s.tField}>
          <Txt style={[s.tLabel,{color:t.ink}]}>YOUR NAME</Txt>
          <View style={[s.tInputWrap,{backgroundColor:t.inputBg,borderColor:focused==='name'?t.inputFocus:t.inputBorder},focused==='name'&&{backgroundColor:t.card}]}>
            <View style={[s.tInputIcon,{backgroundColor:focused==='name'?t.coral:t.inputIconBg,borderRightColor:focused==='name'?(t.isDark?'#09101B':C.ink):t.inputIconBorder}]}><Txt style={[s.tInputIconText,{color:focused==='name'?t.coralText:t.ink}]}>✎</Txt></View>
            <TextInput accessibilityLabel="Your name" value={form.name} onChangeText={v=>patch('name',v)} onFocus={()=>setFocused('name')} onBlur={()=>setFocused('')} placeholder="e.g. Riya Sharma" placeholderTextColor={t.placeholder} style={[s.tInput,{color:t.ink},inputWebReset]} autoCapitalize="words" returnKeyType="next" />
          </View>
        </View>}

        {!isOtp&&<View style={s.tField}>
          <Txt style={[s.tLabel,{color:t.ink}]}>EMAIL</Txt>
          <View style={[s.tInputWrap,{backgroundColor:t.inputBg,borderColor:focused==='email'?t.inputFocus:t.inputBorder},focused==='email'&&{backgroundColor:t.card}]}>
            <View style={[s.tInputIcon,{backgroundColor:focused==='email'?t.coral:t.inputIconBg,borderRightColor:focused==='email'?(t.isDark?'#09101B':C.ink):t.inputIconBorder}]}><Txt style={[s.tInputIconText,{color:focused==='email'?t.coralText:t.ink}]}>@</Txt></View>
            <TextInput accessibilityLabel="Email" value={form.email} onChangeText={v=>patch('email',v)} onFocus={()=>setFocused('email')} onBlur={()=>setFocused('')} placeholder="you@example.com" placeholderTextColor={t.placeholder} style={[s.tInput,{color:t.ink},inputWebReset]} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="next" />
          </View>
        </View>}

        {!isOtp&&<View style={s.tField}>
          <Txt style={[s.tLabel,{color:t.ink}]}>PASSWORD</Txt>
          <View style={[s.tInputWrap,{backgroundColor:t.inputBg,borderColor:focused==='password'?t.inputFocus:t.inputBorder},focused==='password'&&{backgroundColor:t.card}]}>
            <View style={[s.tInputIcon,{backgroundColor:focused==='password'?t.coral:t.inputIconBg,borderRightColor:focused==='password'?(t.isDark?'#09101B':C.ink):t.inputIconBorder}]}><Txt style={[s.tInputIconText,{color:focused==='password'?t.coralText:t.ink}]}>●</Txt></View>
            <TextInput accessibilityLabel="Password" value={form.password} onChangeText={v=>patch('password',v)} onFocus={()=>setFocused('password')} onBlur={()=>setFocused('')} placeholder={registering?'At least 10 characters':'Your password'} placeholderTextColor={t.placeholder} style={[s.tInput,{color:t.ink},inputWebReset]} secureTextEntry={!showPw} autoCapitalize="none" autoComplete={registering?'new-password':'current-password'} textContentType={registering?'newPassword':'password'} returnKeyType="go" onSubmitEditing={submit}/>
            <TapScale accessibilityRole="button" accessibilityLabel={showPw?'Hide password':'Show password'} scaleTo={0.9} onPress={()=>setShowPw(v=>!v)} style={s.pwToggle}>
              <Txt style={[s.pwToggleText,{color:t.textBtn}]}>{showPw?'HIDE':'SHOW'}</Txt>
            </TapScale>
          </View>
        </View>}

        <ErrorBanner error={error} t={t}/>

        <TicketTear inset={18}/>

        <PressableHard accessibilityRole="button" disabled={busy} onPress={submit} style={s.tCtaWrap} shadowStyle={[s.tCtaShadow,{backgroundColor:t.coralShadow}]} innerStyle={[s.tCta,{backgroundColor:t.coral,borderColor:t.isDark?'#09101B':C.ink}]} depth={2.5}>
          {busy&&<SpinDot color={t.coralText} size={14}/>}
          <Txt style={[s.tCtaText,{color:t.coralText}]}>{busy?(isOtp?(isOtpCode?'Checking…':'Sending…'):(registering?'Creating account…':'Signing in…')):(isOtp?(isOtpCode?'Verify & jump in':'Send me a code'):(registering?'Create account':'Sign in'))}</Txt>
          {!busy&&<Txt style={[s.tCtaArrow,{color:t.coralText}]}>→</Txt>}
        </PressableHard>

        <View style={s.authAltRow}>
          {isOtpCode&&<TapScale accessibilityRole="button" disabled={busy} scaleTo={0.93} onPress={resendOtp}><Txt style={[s.otpLink,{color:t.textBtn}]}>Resend code</Txt></TapScale>}
          {isOtpCode&&<View style={[s.authPerkDot,{backgroundColor:t.muted}]}/>}
          <TapScale accessibilityRole="button" scaleTo={0.94} onPress={()=>setMode(isOtp?'login':'otp')}>
            <Txt style={[s.otpLink,{color:t.muted}]}>{isOtp?'Use password instead':'Sign in with OTP instead'}</Txt>
          </TapScale>
        </View>
      </View>
    </Animated.View>

    <View style={s.authFooter}>
      <View style={s.authPerks}>
        <Txt style={[s.authPerkText,{color:t.muted}]}>5-sec log</Txt>
        <View style={[s.authPerkDot,{backgroundColor:t.coral}]}/>
        <Txt style={[s.authPerkText,{color:t.muted}]}>Weekly patterns</Txt>
        <View style={[s.authPerkDot,{backgroundColor:t.coral}]}/>
        <Txt style={[s.authPerkText,{color:t.muted}]}>Private to you</Txt>
      </View>
    </View>
  </View>;

  return <View style={[s.authPage,s.authPageCentered,isWide&&s.authPageWideCentered,{backgroundColor:t.paper}]}>
    {renderTicket()}
  </View>;
}
function OnboardingProfile({form,setForm,error,busy,submit,isWide}){
  const {t}=useTheme();
  const [focused,setFocused]=useState('');
  const inputWebReset=Platform.OS==='web'?{outlineStyle:'none'}:null;
  const patch=(k,v)=>setForm(old=>({...old,[k]:v}));
  return <View style={[s.authPage,s.authPageCentered,isWide&&s.authPageWideCentered,{backgroundColor:t.paper}]}>
    <View style={[s.authSheet,s.authSheetCentered,isWide&&s.authSheetWide,{backgroundColor:t.paper}]}>
      <Reveal delay={40} y={20} style={[s.ticketOuter,s.ticketOuterCentered]}>
        <View style={[s.ticketShadow,{backgroundColor:t.shadow}]} pointerEvents="none"/>
        <View style={[s.ticketCard,{backgroundColor:t.card,borderColor:t.cardBorder}]}>
          <View style={s.ticketMetaRow}>
            <Txt style={[s.ticketStampText,{color:t.muted}]}>First, a quick hello</Txt>
            <View style={s.stepDots}><View style={[s.stepDot,{backgroundColor:t.coral}]}/><View style={[s.stepDot,{backgroundColor:t.inputBorder}]}/></View>
          </View>
          <View style={s.tField}>
            <Txt style={[s.tLabel,{color:t.ink}]}>YOUR NAME</Txt>
            <View style={[s.tInputWrap,{backgroundColor:t.inputBg,borderColor:focused==='name'?t.inputFocus:t.inputBorder},focused==='name'&&{backgroundColor:t.card}]}>
              <View style={[s.tInputIcon,{backgroundColor:focused==='name'?t.coral:t.inputIconBg,borderRightColor:focused==='name'?(t.isDark?'#09101B':C.ink):t.inputIconBorder}]}><Txt style={[s.tInputIconText,{color:focused==='name'?t.coralText:t.ink}]}>✎</Txt></View>
              <TextInput accessibilityLabel="Your name" value={form.name} onChangeText={v=>patch('name',v)} onFocus={()=>setFocused('name')} onBlur={()=>setFocused('')} placeholder="e.g. Riya Sharma" placeholderTextColor={t.placeholder} style={[s.tInput,{color:t.ink},inputWebReset]} autoCapitalize="words" returnKeyType="next" />
            </View>
          </View>
          <View style={s.tField}>
            <Txt style={[s.tLabel,{color:t.ink}]}>YOUR AGE</Txt>
            <View style={[s.tInputWrap,{backgroundColor:t.inputBg,borderColor:focused==='age'?t.inputFocus:t.inputBorder},focused==='age'&&{backgroundColor:t.card}]}>
              <View style={[s.tInputIcon,{backgroundColor:focused==='age'?t.coral:t.inputIconBg,borderRightColor:focused==='age'?(t.isDark?'#09101B':C.ink):t.inputIconBorder}]}><Txt style={[s.tInputIconText,{color:focused==='age'?t.coralText:t.ink}]}>#</Txt></View>
              <TextInput accessibilityLabel="Your age" value={form.age} onChangeText={v=>patch('age',v.replace(/\D/g,'').slice(0,3))} onFocus={()=>setFocused('age')} onBlur={()=>setFocused('')} placeholder="e.g. 24" placeholderTextColor={t.placeholder} style={[s.tInput,{color:t.ink},inputWebReset]} keyboardType="number-pad" returnKeyType="go" onSubmitEditing={submit} maxLength={3}/>
            </View>
          </View>
          <ErrorBanner error={error} t={t}/>
          <TicketTear inset={18}/>
          <Primary onPress={submit} arrow busy={busy}>{busy?'SAVING…':'CONTINUE'}</Primary>
        </View>
      </Reveal>
    </View>
  </View>;
}
function OnboardingNotifications({error,busy,onAllow,onSkip,isWide}){
  const {t}=useTheme();
  return <View style={[s.authPage,s.authPageCentered,isWide&&s.authPageWideCentered,{backgroundColor:t.paper}]}>
    <View style={[s.authSheet,s.authSheetCentered,isWide&&s.authSheetWide,{backgroundColor:t.paper}]}>
      <Reveal delay={40} y={20} style={[s.ticketOuter,s.ticketOuterCentered]}>
        <View style={[s.ticketShadow,{backgroundColor:t.shadow}]} pointerEvents="none"/>
        <View style={[s.ticketCard,{backgroundColor:t.card,borderColor:t.cardBorder}]}>
          <View style={s.ticketMetaRow}>
            <Txt style={[s.ticketStampText,{color:t.muted}]}>Almost done</Txt>
            <View style={s.stepDots}><View style={[s.stepDot,{backgroundColor:t.mint}]}/><View style={[s.stepDot,{backgroundColor:t.coral}]}/></View>
          </View>
          <View style={s.notifyHero}>
            <View style={[s.notifyIconBox,{backgroundColor:t.mint,borderColor:t.isDark?'#09101B':C.ink}]}>
              <BellMark color={t.mintText}/>
            </View>
            <Txt style={[s.notifyTitle,{color:t.ink}]}>Turn on notifications</Txt>
            <Txt style={[s.notifyDesc,{color:t.muted}]}>Get a quick reminder to log snags before they slip away. You can turn this off anytime.</Txt>
          </View>
          <ErrorBanner error={error} t={t}/>
          <TicketTear inset={18}/>
          <Primary onPress={onAllow} arrow busy={busy}>{busy?'Turning on…':'Yes, remind me'}</Primary>
          <TapScale accessibilityRole="button" disabled={busy} scaleTo={0.94} onPress={onSkip} style={s.skipBtn}>
            <Txt style={[s.otpLink,{color:t.muted}]}>Maybe later</Txt>
          </TapScale>
        </View>
      </Reveal>
    </View>
  </View>;
}
function AdminPage({data,busy,error,retry,chrome}){
  const {t}=useTheme();
  return <View style={[s.pageWrap,{backgroundColor:t.paper}]}>
    <PageStage chrome={chrome} eyebrow="SNAG admin" title="Admin" accent="overview" subtitle="A read-only view of accounts and recent activity."/>
    <PageBody pad={chrome.pad}>
      {busy&&!data?<View style={s.stageOverlap}><Empty title="Loading overview…" text="Fetching the latest numbers."/></View>:error&&!data?<View style={s.stageOverlap}><Empty title="Couldn’t load admin data" text={error}/><TapScale onPress={retry} scaleTo={0.94} style={{alignSelf:'center',marginTop:10}}><Txt style={[s.textButton,{color:t.textBtn}]}>Try again →</Txt></TapScale></View>:<>
        <Reveal delay={40} y={16}><View style={[s.adminStats,s.stageOverlap]}><AdminStat label="Accounts" value={data?.users??0} icon="◉" tint={t.mint}/><AdminStat label="Snags" value={data?.snags??0} icon="↗" tint={t.coralBg}/><AdminStat label="Min / wk" value={data?.minutesThisWeek??0} icon="◷" tint={t.isDark?t.cardAlt:'#FFF4E4'}/></View></Reveal>
        <Section title="Recent activity" action="Refresh" onAction={()=>retry()}/>
        {data?.recent?.length?<View style={s.stack}>{data.recent.map((item,idx)=><Reveal key={item.id} delay={Math.min(100+idx*45,320)} y={12}><Card style={s.adminRow}><CategoryMark category={item.category}/><View style={{flex:1,minWidth:0}}><Txt numberOfLines={1} style={[s.cardTitle,{color:t.ink}]}>{item.task}</Txt><Txt numberOfLines={1} style={[s.meta,{color:t.muted}]}>{item.userName} · {item.userPhone||item.userEmail||''}</Txt></View><Txt style={[s.lost,{color:t.ink,backgroundColor:t.badgeBg,borderColor:t.cardBorder}]}>{minsLabel(item.minutes)}</Txt></Card></Reveal>)}</View>:<Empty title="No activity yet" text="New snags will appear here as people log them."/>}
      </>}
    </PageBody>
  </View>;
}
function AdminStat({label,value,icon,tint}){const {t}=useTheme();return <HardCard hoverable shadow={4} radius={16} border={1.75} outerStyle={{flex:1,minWidth:0}} style={s.adminStat}><View style={[s.statIconBox,{backgroundColor:tint??t.mint,borderColor:t.isDark?'#09101B':C.ink,width:32,height:32,borderRadius:9}]}><Txt style={[s.statIcon,{fontSize:16,color:tint===t.mint?t.mintText:t.ink}]}>{icon}</Txt></View><View><Txt style={[s.adminValue,{color:t.ink}]}>{value}</Txt><Txt style={[s.statLabel,{color:t.muted}]}>{label}</Txt></View></HardCard>}
function Profile({reminders,setReminders,goal,setGoal,theme,setTheme,notify,snags,user,go,signOut,chrome}){
  const {t}=useTheme();
  const extra=<View style={s.profileHero}>
    <View style={[s.profileBig,{backgroundColor:t.mint,borderColor:t.stageText}]}><Txt style={[s.profileInitial,{color:t.mintText}]}>{(user?.name||'S').slice(0,1).toUpperCase()}</Txt></View>
    <View style={{flex:1,minWidth:0}}><Txt style={[s.heroKicker,{color:t.stageKicker}]}>Your space</Txt><Txt numberOfLines={1} style={[s.profileName,{color:t.stageText}]}>{user?.name||'SNAG user'}</Txt><Txt numberOfLines={1} style={[s.stageSub,{color:t.stageSub}]}>{user?.phone||user?.email}{user?.age?` · ${user.age} yrs`:''}</Txt></View>
  </View>;
  const themeChoices=[['Warm light','Light'],['Dark','Dark'],['System','System']];
  return <View style={[s.pageWrap,{backgroundColor:t.paper}]}>
    <PageStage chrome={chrome} extra={extra}/>
    <PageBody pad={chrome.pad}>
      <Reveal delay={40} y={18}>
        <HardCard shadow={5} radius={20} outerStyle={s.stageOverlap} style={s.settings}>
          <View style={[s.settingRow,{borderColor:t.divider}]}><View style={{flex:1}}><Txt style={[s.cardTitle,{color:t.ink}]}>Gentle reminders</Txt><Txt style={[s.settingSub,{color:t.muted}]}>A friendly nudge to jot down snags</Txt></View><Switch accessibilityLabel="Gentle reminders" value={reminders} onValueChange={v=>{haptic('select');setReminders(v);}} trackColor={{false:t.switchOff,true:t.coral}} thumbColor={t.switchThumb}/></View>
          <View style={[s.settingRow,{borderColor:t.divider}]}><View style={{flex:1}}><Txt style={[s.cardTitle,{color:t.ink}]}>Weekly goal</Txt><Txt style={[s.settingSub,{color:t.muted}]}>How many patterns you’d like to spot</Txt></View><View style={s.smallControl}><TapScale accessibilityLabel="Decrease weekly goal" scaleTo={0.84} onPress={()=>setGoal(Math.max(1,goal-1))} style={[s.ctrlBtn,{backgroundColor:t.cardAlt,borderColor:t.cardBorder}]}><Txt style={[s.controlText,{color:t.ink}]}>−</Txt></TapScale><NumberPop value={goal} style={[s.goalText,{color:t.ink}]}/><TapScale accessibilityLabel="Increase weekly goal" scaleTo={0.84} onPress={()=>setGoal(Math.min(10,goal+1))} style={[s.ctrlBtn,{backgroundColor:t.cardAlt,borderColor:t.cardBorder}]}><Txt style={[s.controlText,{color:t.ink}]}>＋</Txt></TapScale></View></View>
          <View style={[s.settingRow,{borderBottomWidth:0,flexDirection:'column',alignItems:'stretch',gap:10}]}>
            <View><Txt style={[s.cardTitle,{color:t.ink}]}>Theme</Txt><Txt style={[s.settingSub,{color:t.muted}]}>Pick whatever feels easiest on your eyes</Txt></View>
            <View style={[s.themeSeg,{backgroundColor:t.cardAlt,borderColor:t.cardBorder}]}>{themeChoices.map(([val,lbl])=>{const active=theme===val;return <TapScale key={val} accessibilityRole="radio" accessibilityState={{selected:active}} onPress={()=>{setTheme(val);notify(`Switched to ${lbl}.`);}} activeBounce={active} watch={active} scaleTo={0.94} style={[s.themeSegBtn,active&&{backgroundColor:t.navActiveBg}]}><Txt style={[s.themeSegText,{color:active?t.navActiveIcon:t.muted}]}>{val==='Dark'?'☾  ':val==='Warm light'?'☀  ':''}{lbl}</Txt></TapScale>;})}</View>
          </View>
        </HardCard>
      </Reveal>
      {user?.role==='admin'&&<Reveal delay={110} y={14}><Primary onPress={()=>go('admin')} arrow style={{marginTop:16}}>Open admin overview</Primary></Reveal>}
      <Reveal delay={150} y={14}>
        <Section title="Your data"/>
        <HardCard shadow={4} radius={18} style={s.settings}>
          <View style={[s.settingRow,{borderBottomWidth:0}]}><View style={{flex:1}}><Txt style={[s.cardTitle,{color:t.ink}]}>Export your snags</Txt><Txt style={[s.settingSub,{color:t.muted}]}>Download a copy as a CSV file</Txt></View><TapScale scaleTo={0.93} style={[s.secondary,{backgroundColor:t.mint,borderColor:t.isDark?'#09101B':C.ink}]} onPress={()=>exportSnags(snags,notify)}><Txt style={[s.secondaryText,{color:t.mintText}]}>Export CSV</Txt></TapScale></View>
        </HardCard>
      </Reveal>
      <Reveal delay={210} y={14}>
        <PressableHard onPress={signOut} accessibilityRole="button" style={[s.tCtaWrap,{marginTop:22,marginRight:4,marginBottom:4}]} shadowStyle={[s.tCtaShadow,{backgroundColor:t.isDark?t.coralShadow:C.ink}]} innerStyle={[s.signOut,{backgroundColor:t.signOutBg,borderColor:t.isDark?t.signOutBorder:C.ink}]} depth={2.5}>
          <Txt style={[s.signOutText,{color:t.signOutText}]}>Sign out</Txt>
        </PressableHard>
      </Reveal>
    </PageBody>
  </View>;
}

async function exportSnags(snags,notify){
  const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"';
  const csv=['Task,Blocker,Minutes,Category,Date,Project',...snags.map(x=>[x.task,x.blocker,x.minutes,x.category,x.date,x.project].map(quote).join(','))].join('\n');
  try{
    if(Platform.OS==='web'){
      const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const link=document.createElement('a');link.href=url;link.download='snag-history.csv';link.click();URL.revokeObjectURL(url);
    }else{
      const path=FileSystem.cacheDirectory+'snag-history.csv';await FileSystem.writeAsStringAsync(path,csv,{encoding:FileSystem.EncodingType.UTF8});
      if(await Sharing.isAvailableAsync())await Sharing.shareAsync(path,{mimeType:'text/csv',dialogTitle:'Export your SNAG history'});else notify('Sharing is not available on this device.');
    }
    notify('Your CSV is ready.');
  }catch(error){notify('Could not prepare the export. Please try again.');}
}
function Empty({title,text}){const {t}=useTheme();return <View style={[s.empty,{backgroundColor:t.emptyBg,borderColor:t.emptyBorder}]}><Txt style={[s.emptyTitle,{color:t.ink}]}>{title}</Txt><Txt style={[s.emptyText,{color:t.muted}]}>{text}</Txt></View>}

const s=StyleSheet.create({
 root:{flex:1},safe:{flex:1,backgroundColor:C.paper},splashOverlay:{position:'absolute',top:0,right:0,bottom:0,left:0,alignItems:'center',justifyContent:'center',zIndex:999,overflow:'hidden'},splashBg:{position:'absolute',top:0,left:0,right:0,bottom:0},splashMarkWrap:{width:200,alignItems:'center',justifyContent:'center',position:'relative'},splashMarkIcon:{width:120,height:120},splashWordmark:{width:120,height:40,marginTop:6},splashWaiting:{position:'absolute',top:'100%',left:-40,right:-40,marginTop:22,minHeight:32,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},app:{flex:1,width:'100%',alignSelf:'center',backgroundColor:C.paper},appAuth:{backgroundColor:C.paper},appAuthWide:{justifyContent:'center',backgroundColor:C.ink,paddingVertical:24,paddingHorizontal:24},flex:{flex:1},brand:{flexDirection:'row',alignItems:'center'},
 lockupRow:{flexDirection:'row',alignItems:'center',gap:9},
 wordRow:{flexDirection:'row',alignItems:'flex-end',gap:3},
 wordTitle:{fontFamily:'SmoochSans_900Black',fontSize:28,lineHeight:28,letterSpacing:3.2,includeFontPadding:false},
 wordDot:{width:5.5,height:5.5,borderRadius:3,marginBottom:4},
 pageWrap:{flex:1,width:'100%',backgroundColor:C.paper},
 pageBody:{width:'100%',paddingBottom:12},
 stage:{width:'100%',backgroundColor:C.ink,overflow:'hidden',position:'relative',paddingTop:18,paddingBottom:46},
 stageCompact:{paddingBottom:38},
 stageInner:{position:'relative',zIndex:2},
 stageTopBar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 stageCopy:{marginTop:18},
 stageTitle:{fontSize:40,lineHeight:40,fontWeight:'900',letterSpacing:-0.2,color:C.paper},
 stageSub:{fontSize:18,lineHeight:23,fontWeight:'600',color:'#B8C5D6',marginTop:7},
 stageBack:{alignSelf:'flex-start',marginTop:14,marginBottom:-4,paddingVertical:4,paddingRight:10},
 stageBackText:{color:C.mint,fontSize:16,fontWeight:'700'},
 stageOverlap:{marginTop:-24},
 hardOuter:{position:'relative'},
 hardShadow:{position:'absolute',backgroundColor:C.ink},
 hardInner:{position:'relative',borderColor:C.ink,flexGrow:1},
 avatarWrap:{position:'relative'},
 avatarShadow:{position:'absolute',top:3,left:3,right:-3,bottom:-3,borderRadius:13,backgroundColor:C.coral},
 avatar:{width:38,height:38,borderRadius:13,backgroundColor:C.mint,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:C.paper},
 themeSeg:{flexDirection:'row',borderWidth:1.75,borderRadius:12,padding:3,gap:4},
 themeSegBtn:{flex:1,minHeight:38,borderRadius:8,alignItems:'center',justifyContent:'center'},
 themeSegText:{fontSize:15,fontWeight:'800'},
 avatarText:{color:C.ink,fontSize:18,fontWeight:'900'},
 scroll:{flexGrow:1,width:'100%',paddingBottom:24,backgroundColor:C.paper},
 text:{fontFamily:'SmoochSans_600SemiBold',fontWeight:'normal',color:C.ink},
 eyebrow:{fontSize:15,fontWeight:'700',letterSpacing:0,color:C.muted},
 h1:{fontSize:36,lineHeight:42,fontWeight:'800',letterSpacing:-.2,color:C.ink,marginTop:6,marginBottom:7},
 subtle:{fontSize:19,lineHeight:25,fontWeight:'600',color:C.muted},
 heroSummary:{padding:16},
 heroMetricsRow:{flexDirection:'row',alignItems:'stretch'},
 heroMetricCol:{flex:1,minWidth:0},
 heroLabelRow:{flexDirection:'row',alignItems:'center',gap:7,marginBottom:8},
 heroMiniPill:{width:24,height:24,borderRadius:8,borderWidth:1.5,alignItems:'center',justifyContent:'center',flexShrink:0},
 heroMiniPillText:{fontSize:13,lineHeight:15,fontWeight:'900'},
 heroMetricLabel:{fontSize:14,fontWeight:'700',letterSpacing:0.1},
 heroMetricValue:{fontSize:38,lineHeight:41,fontWeight:'900'},
 heroMetricMeta:{fontSize:14,fontWeight:'600',marginTop:2},
 heroVertRule:{width:1.5,marginHorizontal:14,marginVertical:2},
 heroNoteStrip:{flexDirection:'row',alignItems:'center',gap:9,marginTop:14,paddingHorizontal:12,paddingVertical:10,borderRadius:12,borderWidth:1.25},
 heroNoteDot:{width:8,height:8,borderRadius:4,flexShrink:0},
 heroNoteText:{flex:1,fontSize:15,lineHeight:20,fontWeight:'600'},
 miniBentoRow:{flexDirection:'row',gap:12,marginTop:14},
 miniBentoCard:{padding:14,minHeight:92,justifyContent:'space-between'},
 miniBentoLabel:{fontSize:14,fontWeight:'700',letterSpacing:0.1},
 miniBentoValue:{fontSize:24,lineHeight:27,fontWeight:'900',marginTop:4},
 miniBentoMeta:{fontSize:14,lineHeight:18,fontWeight:'600',marginTop:1},
 takeaway:{padding:16,flexDirection:'row',gap:12,alignItems:'flex-start'},
 spark:{width:36,height:36,borderRadius:11,backgroundColor:'#FFFFFF',borderWidth:1.75,borderColor:C.ink,alignItems:'center',justifyContent:'center',flexShrink:0},
 takeTitle:{fontSize:20,lineHeight:24,fontWeight:'900',color:C.ink,marginBottom:3},
 takeText:{fontSize:17,lineHeight:23,fontWeight:'600',color:'#1F3B3A'},
 primary:{minHeight:54,paddingHorizontal:18,borderRadius:14,backgroundColor:C.coral,borderWidth:2,borderColor:C.ink,alignItems:'center',justifyContent:'center'},
 primaryText:{color:C.ink,fontSize:20,fontWeight:'800'},
 metric:{padding:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 metricSmall:{fontSize:16,fontWeight:'600',color:'#B8C5D6'},
 metricValue:{fontSize:40,lineHeight:44,color:C.paper,fontWeight:'900',marginTop:2},
 trend:{backgroundColor:C.mint,borderWidth:1.75,borderColor:C.mintInk,paddingHorizontal:14,paddingVertical:9,borderRadius:13,alignItems:'center',minWidth:96},
 trendValue:{fontSize:22,lineHeight:24,fontWeight:'900',color:C.ink},
 trendLabel:{fontSize:13,fontWeight:'700',color:C.ink,marginTop:1},
 sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:24,marginBottom:12},
 h2:{fontSize:23,lineHeight:28,fontWeight:'900',letterSpacing:0,color:C.ink},
 textButton:{fontSize:17,fontWeight:'800',color:C.blue,paddingVertical:4},
 card:{padding:14},
 cardPad:{padding:16},
 blocker:{flexDirection:'row',alignItems:'center',gap:12,padding:14},
 blockIcon:{height:42,width:42,borderRadius:12,borderWidth:1.5,borderColor:C.ink,backgroundColor:C.coralBg,alignItems:'center',justifyContent:'center'},
 blockIconText:{fontSize:20,color:C.ink,fontWeight:'800'},
 cardTitle:{fontSize:19,lineHeight:23,fontWeight:'800',color:C.ink},
 meta:{fontSize:15,lineHeight:19,fontWeight:'600',color:C.muted,marginTop:2},
 stack:{gap:12},
 snagOuter:{position:'relative',marginRight:4,marginBottom:4},
 snagShadow:{position:'absolute',top:4,left:4,right:-4,bottom:-4,borderRadius:16,backgroundColor:C.ink},
 snagRow:{position:'relative',backgroundColor:'#FFFFFF',borderWidth:1.75,borderColor:C.ink,borderRadius:16,padding:12,flexDirection:'row',alignItems:'center',gap:11,minHeight:68},
 lost:{fontSize:15,fontWeight:'800',color:C.ink,backgroundColor:'#F2EFEA',borderWidth:1.5,borderColor:C.ink,paddingHorizontal:10,paddingVertical:5,borderRadius:9},
 dock:{width:'100%',height:78,flexDirection:'row',alignItems:'flex-end',justifyContent:'space-around',paddingHorizontal:14,paddingTop:0,borderTopLeftRadius:26,borderTopRightRadius:26,borderBottomLeftRadius:0,borderBottomRightRadius:0,borderTopWidth:4,borderLeftWidth:4,borderRightWidth:4,borderBottomWidth:0,overflow:'visible',zIndex:50},
 dockSlot:{flex:1,height:60,alignItems:'center',justifyContent:'flex-end',position:'relative',overflow:'visible'},
 dockHit:{position:'absolute',bottom:10,alignItems:'center',justifyContent:'flex-end',overflow:'visible'},
 dockCircle:{borderRadius:999,borderWidth:0,alignItems:'center',justifyContent:'center'},
 dockActiveDot:{width:5,height:5,borderRadius:3,marginBottom:1},
 dockTip:{position:'absolute',borderWidth:1.5,borderRadius:8,paddingHorizontal:8,paddingVertical:3,minWidth:46,alignItems:'center',zIndex:60,...(Platform.OS==='web'?{whiteSpace:'nowrap'}:null)},
 dockTipText:{fontSize:13,lineHeight:15,fontWeight:'800',letterSpacing:0.2},
 toast:{position:'absolute',alignSelf:'center',backgroundColor:C.ink,borderWidth:2,borderColor:C.mint,borderRadius:12,paddingHorizontal:16,paddingVertical:11},
 toastText:{fontSize:17,lineHeight:22,color:C.paper,fontWeight:'700'},
 formCard:{paddingHorizontal:18,paddingTop:18,paddingBottom:18},
 field:{marginBottom:16},
 labelRow:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:8,marginBottom:7},
 fieldCount:{fontSize:13,fontWeight:'700',letterSpacing:0.3},
 label:{fontSize:17,lineHeight:21,fontWeight:'800',color:C.ink,marginBottom:7},
 hint:{fontSize:15,fontWeight:'600',color:C.muted},
 snagInputOuter:{position:'relative',marginRight:3,marginBottom:3},
 snagInputShadow:{position:'absolute',top:3,left:3,right:-3,bottom:-3,borderRadius:12},
 snagInputBox:{flexDirection:'row',alignItems:'stretch',borderWidth:2,borderRadius:12,overflow:'hidden',minHeight:50},
 snagInputRail:{width:42,alignItems:'center',justifyContent:'center',borderRightWidth:2,flexShrink:0},
 snagInputRailTop:{justifyContent:'flex-start',paddingTop:14},
 snagInputField:{flex:1,minWidth:0,fontFamily:'SmoochSans_600SemiBold',fontWeight:'normal',paddingHorizontal:13,paddingVertical:11,fontSize:19,minHeight:46},
 snagInputMultiline:{minHeight:92,paddingTop:12},
 input:{fontFamily:'SmoochSans_600SemiBold',fontWeight:'normal',width:'100%',borderWidth:1.75,borderColor:'#D3D9D6',borderRadius:13,backgroundColor:'#FFFCF9',color:C.ink,paddingHorizontal:14,paddingVertical:12,fontSize:19,minHeight:50},
 inputFocus:{borderColor:C.ink,backgroundColor:'#FFFFFF'},
 multiline:{minHeight:88},
 timeOptions:{flexDirection:'row',gap:7},
 timeOption:{flex:1,borderWidth:1.75,borderColor:'#D3D9D6',backgroundColor:'#FFFCF9',borderRadius:12,minHeight:46,alignItems:'center',justifyContent:'center'},
 timeSelected:{backgroundColor:C.mint,borderColor:C.ink},
 timeText:{fontSize:16,fontWeight:'700',color:'#526072'},
 timeTextSelected:{color:C.ink,fontWeight:'900'},
 chipWrap:{flexDirection:'row',flexWrap:'wrap',gap:7},
 categoryChip:{borderWidth:1.75,borderColor:'#D3D9D6',borderRadius:12,paddingHorizontal:12,paddingVertical:8,backgroundColor:'#FFFCF9'},
 categorySelected:{backgroundColor:C.mint,borderColor:C.ink},
 categoryText:{fontSize:16,fontWeight:'700',color:'#526072'},
 categoryTextSelected:{color:C.ink,fontWeight:'900'},
 formFoot:{fontSize:15,fontWeight:'600',color:C.muted,textAlign:'center',marginTop:12},
 searchCard:{flexDirection:'row',alignItems:'center',overflow:'hidden',minHeight:52},
 searchIcon:{width:46,minHeight:50,alignItems:'center',justifyContent:'center',backgroundColor:'#F2EFEA',borderRightWidth:1.75,borderRightColor:'#E3E6E3'},
 searchInput:{flex:1,minWidth:0,fontFamily:'SmoochSans_600SemiBold',fontWeight:'normal',color:C.ink,paddingHorizontal:13,paddingVertical:12,fontSize:19},
 filterRow:{gap:7,paddingTop:14,paddingBottom:4},
 filter:{borderWidth:1.75,borderColor:'#D3D9D6',backgroundColor:'#FFFFFF',borderRadius:11,paddingHorizontal:13,paddingVertical:7},
 filterSelected:{backgroundColor:C.ink,borderColor:C.ink},
 filterText:{fontSize:16,fontWeight:'700',color:'#526072'},
 filterTextSelected:{color:C.paper,fontWeight:'800'},
 detailPanel:{paddingHorizontal:18,paddingTop:18,paddingBottom:18},
 detailTag:{alignSelf:'flex-start',backgroundColor:C.mint,borderWidth:1.5,borderColor:C.ink,borderRadius:10,paddingHorizontal:11,paddingVertical:4,marginBottom:14},
 detailTagText:{color:C.ink,fontSize:15,fontWeight:'800'},
 detailKicker:{fontSize:15,fontWeight:'700',color:C.muted},
 detailBody:{fontSize:21,lineHeight:28,fontWeight:'600',color:C.ink,marginTop:6,marginBottom:10},
 detailTime:{backgroundColor:'#F2EFEA',borderWidth:1.5,borderColor:C.ink,paddingHorizontal:14,paddingVertical:12,borderRadius:13,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
 detailTimeLabel:{fontSize:17,fontWeight:'700',color:C.muted},
 detailTimeVal:{fontSize:22,fontWeight:'900',color:C.ink},
 statGrid:{flexDirection:'row',gap:12},
 stat:{padding:16,minHeight:138,justifyContent:'space-between'},
 statIconBox:{width:36,height:36,borderRadius:10,borderWidth:1.5,borderColor:C.ink,alignItems:'center',justifyContent:'center',marginBottom:10},
 statIcon:{fontSize:18,fontWeight:'800',color:C.ink},
 statValue:{fontSize:28,lineHeight:32,fontWeight:'900',color:C.ink},
 statLabel:{fontSize:15,lineHeight:19,fontWeight:'600',color:C.muted,marginTop:4},
 chartHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:12},
 goodTrend:{fontSize:15,fontWeight:'800',color:C.ink,backgroundColor:C.mint,borderWidth:1.5,borderColor:C.ink,paddingHorizontal:9,paddingVertical:5,borderRadius:9},
 chart:{height:82,flexDirection:'row',alignItems:'flex-end',gap:8,marginTop:4},
 bar:{flex:1,borderRadius:6,borderWidth:1.5,borderColor:C.ink},
 barLabels:{flexDirection:'row',justifyContent:'space-between',marginTop:7},
 barLabel:{fontSize:12,fontWeight:'700',color:C.muted},
 nextStep:{padding:16},
 nextKicker:{fontSize:15,fontWeight:'800',color:C.ink},
 nextText:{fontSize:17,lineHeight:23,fontWeight:'600',color:'#1F3B3A',marginTop:6,marginBottom:4},
 fixCard:{padding:15},
 fixTop:{flexDirection:'row',gap:12},
 fixSymbol:{width:40,height:40,borderRadius:12,backgroundColor:C.mint,borderWidth:1.75,borderColor:C.ink,alignItems:'center',justifyContent:'center',flexShrink:0},
 fixDesc:{fontSize:16,lineHeight:22,fontWeight:'600',color:C.muted,marginTop:4,marginBottom:12},
 fixActions:{flexDirection:'row',gap:8,paddingLeft:52},
 secondary:{borderWidth:1.75,borderColor:C.ink,backgroundColor:'#FFFFFF',borderRadius:10,paddingHorizontal:13,paddingVertical:8,minHeight:38,justifyContent:'center'},
 secondaryActive:{backgroundColor:C.mint},
 secondaryTried:{backgroundColor:C.ink},
 secondaryText:{fontSize:16,fontWeight:'800',color:C.ink},
 savedSummary:{padding:16,flexDirection:'row',alignItems:'center',gap:14},
 savedPill:{alignItems:'center',minWidth:48},
 savedNum:{fontSize:28,lineHeight:30,fontWeight:'900',color:C.mint},
 savedLbl:{fontSize:14,fontWeight:'700',color:'#B8C5D6'},
 savedDivider:{width:1.5,height:32,backgroundColor:'rgba(184,197,214,0.28)'},
 savedNote:{flex:1,fontSize:17,lineHeight:22,fontWeight:'600',color:'#B8C5D6'},
 empty:{backgroundColor:'#F7F4EE',borderWidth:1.75,borderStyle:'dashed',borderColor:'#93A2B2',borderRadius:16,padding:22,alignItems:'center'},
 emptyTitle:{fontSize:19,fontWeight:'800',color:C.ink},
 emptyText:{fontSize:17,lineHeight:22,fontWeight:'600',color:C.muted,marginTop:4,textAlign:'center'},
 profileHero:{flexDirection:'row',alignItems:'center',gap:14,marginTop:18},
 profileBig:{width:58,height:58,borderRadius:18,backgroundColor:C.mint,borderWidth:2,borderColor:C.paper,alignItems:'center',justifyContent:'center'},
 profileInitial:{fontSize:26,fontWeight:'900',color:C.ink},
 profileName:{fontSize:32,lineHeight:35,fontWeight:'900',color:C.paper,marginVertical:1},
 settings:{paddingHorizontal:16},
 settingRow:{minHeight:68,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,borderBottomWidth:1.5,borderColor:'#E6E4DF',paddingVertical:11},
 settingSub:{fontSize:15,lineHeight:19,fontWeight:'600',color:C.muted,marginTop:2},
 smallControl:{flexDirection:'row',alignItems:'center',gap:8},
 ctrlBtn:{width:32,height:32,borderRadius:9,borderWidth:1.75,borderColor:C.ink,backgroundColor:'#F2EFEA',alignItems:'center',justifyContent:'center'},
 controlText:{fontSize:18,color:C.ink,fontWeight:'900',lineHeight:20},
 goalText:{fontSize:19,fontWeight:'900',color:C.ink,minWidth:20,textAlign:'center'},
 adminStats:{flexDirection:'row',gap:9},
 adminStat:{padding:12,minHeight:118,justifyContent:'space-between'},
 adminValue:{fontSize:28,lineHeight:32,fontWeight:'900',color:C.ink},
 adminRow:{flexDirection:'row',alignItems:'center',gap:10,padding:12,minHeight:64},
 signOut:{minHeight:54,borderRadius:14,borderWidth:2,alignItems:'center',justifyContent:'center',paddingHorizontal:18},
 signOutText:{fontSize:20,fontWeight:'900',letterSpacing:0.4},authLoading:{flex:1,alignItems:'center',justifyContent:'center',padding:30,backgroundColor:C.ink},
heroKicker:{fontSize:16,fontWeight:'700',letterSpacing:0,color:'#93A7BE',marginBottom:6},
authPage:{flex:1,backgroundColor:C.paper},
authPageCentered:{justifyContent:'center'},
authPageWideCentered:{justifyContent:'center',alignItems:'center'},
authSheet:{flex:1,backgroundColor:C.paper,paddingHorizontal:18,paddingBottom:26},
authSheetCentered:{justifyContent:'center',paddingVertical:28,width:'100%'},
authSheetWide:{flex:0.96,justifyContent:'center',paddingHorizontal:38,paddingVertical:34,backgroundColor:C.paper},
ticketOuter:{position:'relative',marginTop:-26,marginRight:5,marginBottom:5},
ticketOuterCentered:{marginTop:0},
 ticketShadow:{position:'absolute',top:5,left:5,right:-5,bottom:-5,borderRadius:22,backgroundColor:C.ink},
ticketCard:{position:'relative',backgroundColor:'#FFFFFF',borderWidth:2,borderColor:C.ink,borderRadius:22,paddingHorizontal:18,paddingTop:16,paddingBottom:18,overflow:'hidden'},
ticketMetaRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:13},
ticketStampText:{fontSize:13,fontWeight:'800',letterSpacing:1.4,color:C.muted},
ticketNoPill:{backgroundColor:C.mint,borderWidth:1.5,borderColor:C.ink,borderRadius:8,paddingHorizontal:9,paddingVertical:2},
ticketNoText:{fontSize:12,fontWeight:'800',letterSpacing:1,color:C.ink},
modeTabs:{flexDirection:'row',backgroundColor:'#F2EFEA',borderWidth:1.5,borderColor:C.ink,borderRadius:13,padding:3,marginBottom:16,gap:3},
modeTab:{flex:1,minHeight:40,borderRadius:9,alignItems:'center',justifyContent:'center'},
modeTabActive:{backgroundColor:C.ink},
modeTabText:{fontSize:15,fontWeight:'800',letterSpacing:0.9,color:C.muted},
modeTabTextActive:{color:C.paper},
tField:{marginBottom:13},
tLabel:{fontSize:14,fontWeight:'800',letterSpacing:1.1,color:C.ink,marginBottom:6},
tInputWrap:{flexDirection:'row',alignItems:'center',borderWidth:1.75,borderColor:'#D3D9D6',borderRadius:13,backgroundColor:'#FFFCF9',overflow:'hidden',minHeight:50},
tInputWrapFocus:{borderColor:C.ink,backgroundColor:'#FFFFFF'},
tInputIcon:{width:40,minHeight:48,alignItems:'center',justifyContent:'center',backgroundColor:'#F2EFEA',borderRightWidth:1.5,borderRightColor:'#E3E6E3'},
tInputIconFocus:{backgroundColor:C.coral,borderRightColor:C.ink},
tInputIconText:{fontSize:17,fontWeight:'800',color:C.ink},
tInput:{flex:1,minWidth:0,fontFamily:'SmoochSans_600SemiBold',fontWeight:'normal',color:C.ink,paddingHorizontal:12,paddingVertical:11,fontSize:19},
pwToggle:{paddingHorizontal:12,paddingVertical:10},
pwToggleText:{fontSize:13,fontWeight:'800',letterSpacing:0.9,color:C.blue},
tError:{flexDirection:'row',alignItems:'center',gap:9,backgroundColor:C.coralBg,borderWidth:1.5,borderColor:C.coral,borderRadius:11,padding:10,marginBottom:10},
tErrorMark:{width:22,height:22,borderRadius:11,backgroundColor:C.coral,color:C.ink,fontSize:15,fontWeight:'900',textAlign:'center',lineHeight:21},
tErrorText:{flex:1,fontSize:16,lineHeight:20,fontWeight:'700',color:'#8E2431'},
ticketTear:{flexDirection:'row',alignItems:'center',marginHorizontal:-18,marginTop:8,marginBottom:16,height:18,position:'relative'},
ticketDashLine:{flex:1,height:0,borderTopWidth:1.75,borderStyle:'dashed',borderColor:'#CBD1CE',marginHorizontal:12},
ticketNotchLeft:{width:18,height:18,borderRadius:9,backgroundColor:C.paper,borderWidth:2,borderColor:C.ink,marginLeft:-10},
ticketNotchRight:{width:18,height:18,borderRadius:9,backgroundColor:C.paper,borderWidth:2,borderColor:C.ink,marginRight:-10},
tCtaWrap:{position:'relative',marginRight:4,marginBottom:4},
tCtaShadow:{position:'absolute',top:4,left:4,right:-4,bottom:-4,borderRadius:14,backgroundColor:C.ink},
tCta:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,minHeight:54,borderRadius:14,backgroundColor:C.coral,borderWidth:2,borderColor:C.ink},
tCtaText:{fontSize:20,fontWeight:'900',letterSpacing:1.1,color:C.ink},
tCtaArrow:{fontSize:21,fontWeight:'900',color:C.ink},
authFooter:{marginTop:24,alignItems:'center'},
authPerks:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap',justifyContent:'center'},
authPerkText:{fontSize:15,fontWeight:'700',letterSpacing:0,color:C.muted},
authPerkDot:{width:4,height:4,borderRadius:2,backgroundColor:C.coral},
otpEmailRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,marginBottom:10},
otpEmailText:{flex:1,fontSize:16,fontWeight:'700'},
otpLink:{fontSize:16,fontWeight:'800',paddingVertical:2},
devOtpChip:{alignSelf:'flex-start',borderWidth:1.5,borderRadius:10,paddingHorizontal:11,paddingVertical:5,marginBottom:12},
devOtpText:{fontSize:14,fontWeight:'800'},
otpBoxRow:{flexDirection:'row',gap:7,position:'relative',justifyContent:'space-between'},
otpBox:{flex:1,height:54,borderWidth:2,borderRadius:12,alignItems:'center',justifyContent:'center'},
otpDigit:{fontSize:26,fontWeight:'900'},
otpHiddenInput:{position:'absolute',top:0,left:0,right:0,bottom:0,opacity:0.01,fontSize:22},
authAltRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,marginTop:14},
stepDots:{flexDirection:'row',gap:6,alignItems:'center'},
stepDot:{width:9,height:9,borderRadius:5},
notifyHero:{alignItems:'center',paddingTop:6,paddingBottom:12},
notifyIconBox:{width:64,height:64,borderRadius:20,borderWidth:2,alignItems:'center',justifyContent:'center',marginBottom:14},
notifyTitle:{fontSize:26,fontWeight:'900',textAlign:'center',marginBottom:6},
notifyDesc:{fontSize:17,lineHeight:23,fontWeight:'600',textAlign:'center',paddingHorizontal:6},
skipBtn:{alignItems:'center',paddingTop:14,paddingBottom:2},
});
