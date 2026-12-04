import { cloneElement, isValidElement, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Dimensions, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

const FW = Math.min(Dimensions.get('window').width - 40, 340);
const ASPECTS = [{ label: '1:1', v: 1 }, { label: '4:5', v: 0.8 }, { label: '3:4', v: 0.75 }, { label: '16:9', v: 16 / 9 }];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function Slider({ label, min, max, step, value, onChange, accent, fmt }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; accent: string; fmt?: (v: number) => string }) {
  const [w, setW] = useState(1);
  const latest = useRef({ min, max, step, onChange, w });
  latest.current = { min, max, step, onChange, w };
  const apply = (x: number) => { const L = latest.current; const r = clamp(x / L.w, 0, 1); const raw = L.min + r * (L.max - L.min); L.onChange(Math.round(raw / L.step) * L.step); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: e => apply(e.nativeEvent.locationX),
    onPanResponderMove: e => apply(e.nativeEvent.locationX),
  })).current;
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <View style={sl.row}>
      <Text style={sl.label}>{label}</Text>
      <View style={sl.trackWrap} onLayout={e => setW(e.nativeEvent.layout.width)} {...pan.panHandlers}>
        <View style={sl.track} />
        <View style={[sl.fill, { width: pct + '%', backgroundColor: accent }]} />
        <View style={[sl.thumb, { left: pct + '%', backgroundColor: accent, shadowColor: accent }]} />
      </View>
      <Text style={sl.val}>{fmt ? fmt(value) : value.toFixed(2)}</Text>
    </View>
  );
}
const sl = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  label: { color: '#b9a8c4', fontSize: 11, width: 74, letterSpacing: 0.6 },
  trackWrap: { flex: 1, height: 26, justifyContent: 'center', position: 'relative' },
  track: { position: 'absolute', left: 0, right: 0, height: 6, borderRadius: 3, backgroundColor: '#3a4048' },
  fill: { position: 'absolute', left: 0, height: 6, borderRadius: 3 },
  thumb: { position: 'absolute', width: 16, height: 16, borderRadius: 8, marginLeft: -8, shadowOpacity: 0.8, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  val: { color: '#f7efe4', fontSize: 11, width: 46, textAlign: 'right' },
});

export default function PhotoEditor({ frameRef, selectedImage, onSave, children }: { frameRef: RefObject<View | null>; selectedImage?: string; onSave: () => void; children?: ReactNode }) {
  const [aspect, setAspect] = useState(0.8);
  const [radius, setRadius] = useState(18);
  const [bright, setBright] = useState(1);
  const [warm, setWarm] = useState(0);
  const [rot, setRot] = useState(0);
  const [scale, setScale] = useState(1.15);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const scaleRef = useRef(scale); scaleRef.current = scale;
  const pinchStart = useRef(1.15);
  const FH = Math.round(FW / aspect);

  const pan = Gesture.Pan().onChange(e => { setPos(p => ({ x: p.x + e.changeX, y: p.y + e.changeY })); });
  const pinch = Gesture.Pinch()
    .onStart(() => { pinchStart.current = scaleRef.current; })
    .onUpdate(e => { setScale(clamp(pinchStart.current * e.scale, 0.6, 3)); });
  const composed = Gesture.Simultaneous(pan, pinch);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = frameRef.current as unknown as HTMLElement | null;
    if (!node) return;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); setScale(s => clamp(s * (e.deltaY < 0 ? 1.08 : 0.92), 0.6, 3)); };
    node.addEventListener('wheel', onWheel, { passive: false });
    const st = document.createElement('style');
    st.textContent = '::-webkit-scrollbar{width:10px}::-webkit-scrollbar-track{background:#1c2026}::-webkit-scrollbar-thumb{background:linear-gradient(#f2764b,#d6246e);border-radius:8px;border:2px solid #1c2026}::-webkit-scrollbar-thumb:hover{background:linear-gradient(#ffb347,#d6246e)}';
    document.head.appendChild(st);
    return () => { node.removeEventListener('wheel', onWheel); document.head.removeChild(st); };
  }, [frameRef]);

  const reset = () => { setPos({ x: 0, y: 0 }); setScale(1.15); setRot(0); setRadius(18); setBright(1); setWarm(0); setFlipH(false); setFlipV(false); setAspect(0.8); };
  const kid = isValidElement(children) ? cloneElement(children as any, { block: pan }) : children;
  const imgTransform = [{ translateX: pos.x }, { translateY: pos.y }, { rotate: rot + 'deg' }, { scale }, { scaleX: flipH ? -1 : 1 }, { scaleY: flipV ? -1 : 1 }];

  return (
    <View style={s.wrap}>
      <View ref={frameRef} collapsable={false} style={[s.frame, { width: FW, height: FH, borderRadius: radius }]}>
        <GestureDetector gesture={composed}>
          <View style={[s.imgWrap, { width: FW * 1.5, height: FH * 1.5, left: -FW * 0.25, top: -FH * 0.25, transform: imgTransform }]}>
            <View style={s.imgBox}>
              {selectedImage ? (
                <View style={s.imgBox}><Text style={s.loading}></Text></View>
              ) : null}
            </View>
          </View>
        </GestureDetector>
        {bright < 1 && <View pointerEvents="none" style={[s.overlay, { backgroundColor: '#000', opacity: 1 - bright }]} />}
        {bright > 1 && <View pointerEvents="none" style={[s.overlay, { backgroundColor: '#fff', opacity: (bright - 1) * 0.8 }]} />}
        {warm > 0 && <View pointerEvents="none" style={[s.overlay, { backgroundColor: '#ff7a29', opacity: warm * 0.3 }]} />}
        {warm < 0 && <View pointerEvents="none" style={[s.overlay, { backgroundColor: '#39c6ff', opacity: -warm * 0.3 }]} />}
        {kid}
      </View>
      <Text style={s.hint}>Тяни фото мышью/пальцем · колесо или пинч — зум · двойной клик по стикеру — размер</Text>
      <View style={s.panel}>
        <Text style={s.panelTitle}>Обрезка и вид кадра</Text>
        <View style={s.chips}>
          {ASPECTS.map(a => (
            <Pressable key={a.label} style={[s.chip, aspect === a.v && s.chipOn]} onPress={() => setAspect(a.v)}>
              <Text style={[s.chipTxt, aspect === a.v && s.chipTxtOn]}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
        <Slider label="Масштаб" min={0.6} max={3} step={0.05} value={scale} onChange={setScale} accent="#ffd33d" fmt={v => v.toFixed(2) + '×'} />
        <Slider label="Поворот" min={-180} max={180} step={5} value={rot} onChange={setRot} accent="#8b3dff" fmt={v => v + '°'} />
        <Slider label="Углы" min={0} max={40} step={2} value={radius} onChange={setRadius} accent="#39c6ff" fmt={v => v + 'px'} />
        <Slider label="Яркость" min={0.4} max={1.6} step={0.05} value={bright} onChange={setBright} accent="#ffb347" />
        <Slider label="Тон" min={-1} max={1} step={0.1} value={warm} onChange={setWarm} accent="#f2764b" fmt={v => (v > 0 ? 'тепл ' : v < 0 ? 'хол ' : 'нейтр ') + Math.abs(v).toFixed(1)} />
        <View style={s.toggles}>
          <Pressable style={[s.tgl, flipH && s.tglOnH]} onPress={() => setFlipH(v => !v)}><Text style={[s.tglTxt, flipH && s.tglTxtOn]}>⇋ отразить по гориз.</Text></Pressable>
          <Pressable style={[s.tgl, flipV && s.tglOnV]} onPress={() => setFlipV(v => !v)}><Text style={[s.tglTxt, flipV && s.tglTxtOn]}>⇵ отразить по верт.</Text></Pressable>
        </View>
        <View style={s.actions}>
          <Pressable style={s.reset} onPress={reset}><Text style={s.resetTxt}>Сброс</Text></Pressable>
          <Pressable style={s.save} onPress={onSave}><Text style={s.saveTxt}>Сохранить кадр</Text></Pressable>
        </View>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  wrap: { alignItems: 'center' },
  frame: { backgroundColor: '#2b2033', overflow: 'hidden', borderWidth: 1, borderColor: '#433152', position: 'relative' },
  imgWrap: { position: 'absolute' },
  imgBox: { width: '100%', height: '100%' },
  loading: { color: '#b9a8c4' },
  overlay: { ...StyleSheet.absoluteFillObject },
  hint: { color: '#b9a8c4', fontSize: 11, marginTop: 10, marginBottom: 12, textAlign: 'center' },
  panel: { width: FW, backgroundColor: '#2f343c', borderWidth: 1, borderColor: '#433152', borderRadius: 16, padding: 14 },
  panelTitle: { color: '#ffd33d', fontSize: 12, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 10 },
  chips: { flexDirection: 'row', gap: 6, marginBottom: 12, flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderColor: '#433152', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#25292e' },
  chipOn: { borderColor: '#ffd33d', backgroundColor: '#3a2c14' },
  chipTxt: { color: '#b9a8c4', fontSize: 12 },
  chipTxtOn: { color: '#ffd33d', fontWeight: '700' },
  toggles: { flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 12, flexWrap: 'wrap' },
  tgl: { borderWidth: 1, borderColor: '#433152', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#25292e' },
  tglOnH: { borderColor: '#39c6ff', backgroundColor: '#12303a' },
  tglOnV: { borderColor: '#d6246e', backgroundColor: '#3a1226' },
  tglTxt: { color: '#b9a8c4', fontSize: 12 },
  tglTxtOn: { color: '#f7efe4', fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10 },
  reset: { flex: 1, borderWidth: 1, borderColor: '#e8474b', borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  resetTxt: { color: '#e8474b', fontWeight: '700', fontSize: 13 },
  save: { flex: 2, backgroundColor: '#ffd33d', borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  saveTxt: { color: '#2a1608', fontWeight: '800', fontSize: 13 },
});