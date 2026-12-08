import 'package:flutter/material.dart';
import 'camera_page.dart';
class OptivaApp extends StatelessWidget {
  const OptivaApp({super.key});
  @override Widget build(BuildContext context) => MaterialApp(
    title: 'OPTIVA', debugShowCheckedModeBanner: false,
    theme: ThemeData(brightness: Brightness.dark, scaffoldBackgroundColor: const Color(0xFF050505),
      colorScheme: const ColorScheme.dark(primary: Color(0xFFC8C8C8), surface: Color(0xFF171717)),
      useMaterial3: true),
    home: const CameraPage(),
  );
}
