import 'dart:io';
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:path_provider/path_provider.dart';
import 'timestamp_settings.dart';
import 'timestamp_studio_page.dart';

class CameraPage extends StatefulWidget {
  const CameraPage({super.key});
  @override State<CameraPage> createState() => _CameraPageState();
}
class _CameraPageState extends State<CameraPage> with WidgetsBindingObserver {
  CameraController? controller;
  List<CameraDescription> cameras = [];
  bool loading = true, recording = false, videoMode = false;
  String? error;
  TimestampSettings stamp = TimestampSettings.defaults();

  @override void initState() { super.initState(); WidgetsBinding.instance.addObserver(this); _loadStamp(); _initCamera(); }
  Future<void> _loadStamp() async { final s = await TimestampSettings.load(); if (mounted) setState(() => stamp = s); }
  Future<void> _initCamera({int index = 0}) async {
    setState(() { loading = true; error = null; });
    try {
      cameras = await availableCameras();
      if (cameras.isEmpty) throw CameraException('NoCamera', 'No camera available');
      await controller?.dispose();
      final c = CameraController(cameras[index.clamp(0, cameras.length-1)], ResolutionPreset.max, enableAudio: true);
      await c.initialize();
      if (!mounted) { await c.dispose(); return; }
      setState(() { controller = c; loading = false; });
    } catch (e) { if (mounted) setState(() { loading = false; error = '$e'; }); }
  }
  @override void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive || state == AppLifecycleState.paused) {
      controller?.dispose(); controller = null;
    } else if (state == AppLifecycleState.resumed) { _initCamera(); }
  }
  Future<Directory> _folder() async {
    final root = await getApplicationDocumentsDirectory();
    final dir = Directory('${root.path}/OPTIVA');
    if (!await dir.exists()) await dir.create(recursive: true);
    return dir;
  }
  Future<void> _photo() async {
    final c = controller; if (c == null || !c.value.isInitialized) return;
    try {
      final x = await c.takePicture(); final dir = await _folder();
      final name = 'OPTIVA_${DateTime.now().millisecondsSinceEpoch}.jpg';
      await x.saveTo('${dir.path}/$name'); _toast('Saved $name');
    } catch (e) { _toast('Capture failed: $e'); }
  }
  Future<void> _record() async {
    final c = controller; if (c == null || !c.value.isInitialized) return;
    try {
      if (recording) {
        final x = await c.stopVideoRecording(); final dir = await _folder();
        final name = 'OPTIVA_VIDEO_${DateTime.now().millisecondsSinceEpoch}.mp4';
        await File(x.path).copy('${dir.path}/$name');
        setState(() => recording = false); _toast('Saved $name');
      } else { await c.startVideoRecording(); setState(() => recording = true); }
    } catch (e) { setState(() => recording = false); _toast('Video failed: $e'); }
  }
  Future<void> _switch() async {
    if (recording || cameras.length < 2 || controller == null) return;
    final i = cameras.indexOf(controller!.description);
    await _initCamera(index: (i + 1) % cameras.length);
  }
  void _toast(String s) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(s)));
  @override void dispose() { WidgetsBinding.instance.removeObserver(this); controller?.dispose(); super.dispose(); }

  @override Widget build(BuildContext context) {
    final c = controller;
    return Scaffold(body: SafeArea(child: Column(children: [
      Padding(padding: const EdgeInsets.fromLTRB(18,8,18,12), child: Row(children: [
        Image.asset('assets/branding/optiva_logo.webp', width: 38, height: 38, errorBuilder: (_,__,___) => const Icon(Icons.camera_alt, size: 34)),
        const SizedBox(width: 10),
        const Text('OPTIVA', style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold, letterSpacing: 3)),
        const Spacer(),
        IconButton(icon: const Icon(Icons.text_fields), tooltip: 'Timestamp Studio', onPressed: () async {
          await Navigator.push(context, MaterialPageRoute(builder: (_) => const TimestampStudioPage())); await _loadStamp();
        }),
        IconButton(icon: const Icon(Icons.flip_camera_ios_outlined), onPressed: _switch),
      ])),
      Expanded(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 12), child: ClipRRect(
        borderRadius: BorderRadius.circular(26),
        child: Stack(fit: StackFit.expand, children: [
          if (c != null && c.value.isInitialized) CameraPreview(c)
          else Container(color: const Color(0xFF151515), alignment: Alignment.center,
            child: loading ? const CircularProgressIndicator() : Text(error ?? 'Camera unavailable', textAlign: TextAlign.center)),
          if (stamp.enabled) Positioned(left: 16, bottom: 18, child: _stampPreview()),
          if (recording) const Positioned(top: 16,left: 16,child: Text('● REC',style: TextStyle(color: Colors.red,fontWeight: FontWeight.bold))),
        ]),
      ))),
      const SizedBox(height: 12),
      Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        TextButton(onPressed: recording ? null : () => setState(() => videoMode=false),
          child: Text('PHOTO',style: TextStyle(color: !videoMode ? Colors.white : Colors.white38,letterSpacing: 2))),
        const SizedBox(width: 24),
        TextButton(onPressed: recording ? null : () => setState(() => videoMode=true),
          child: Text('VIDEO',style: TextStyle(color: videoMode ? Colors.white : Colors.white38,letterSpacing: 2))),
      ]),
      const SizedBox(height: 10),
      Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
        const SizedBox(width: 52, child: Icon(Icons.photo_library_outlined,color: Colors.white54)),
        GestureDetector(onTap: videoMode ? _record : _photo, child: Container(width:76,height:76,
          padding: const EdgeInsets.all(7), decoration: BoxDecoration(shape: BoxShape.circle,border: Border.all(color: const Color(0xFFC8C8C8),width:3)),
          child: DecoratedBox(decoration: BoxDecoration(color: recording ? Colors.red : Colors.white,
            shape: recording ? BoxShape.rectangle : BoxShape.circle, borderRadius: recording ? BorderRadius.circular(8) : null)))),
        const SizedBox(width: 52, child: Icon(Icons.tune,color: Colors.white54)),
      ]),
      const SizedBox(height: 18),
    ])));
  }
  Widget _stampPreview() {
    final now = DateTime.now();
    final date = DateFormat(stamp.dateFormat).format(now);
    final time = DateFormat(stamp.use24Hour ? 'HH:mm:ss' : 'hh:mm:ss a').format(now);
    return Container(padding: const EdgeInsets.symmetric(horizontal:8,vertical:5),
      decoration: BoxDecoration(color: stamp.backgroundEnabled ? Colors.black.withValues(alpha: stamp.backgroundOpacity) : Colors.transparent,borderRadius: BorderRadius.circular(5)),
      child: Text('${stamp.showDate ? date : ''}${stamp.showDate && stamp.showTime ? '  ' : ''}${stamp.showTime ? time : ''}',
        style: TextStyle(color: Color(stamp.textColor),fontSize: stamp.fontSize,fontWeight: FontWeight.w600)));
  }
}
