import 'package:shared_preferences/shared_preferences.dart';
class TimestampSettings {
  final bool enabled, showDate, showTime, use24Hour, backgroundEnabled;
  final String dateFormat;
  final double fontSize, backgroundOpacity;
  final int textColor;
  const TimestampSettings({required this.enabled,required this.showDate,required this.showTime,required this.use24Hour,
    required this.dateFormat,required this.fontSize,required this.textColor,required this.backgroundEnabled,required this.backgroundOpacity});
  factory TimestampSettings.defaults() => const TimestampSettings(enabled:true,showDate:true,showTime:true,use24Hour:true,
    dateFormat:'dd/MM/yyyy',fontSize:14,textColor:0xFFFFFFFF,backgroundEnabled:true,backgroundOpacity:0.35);
  TimestampSettings copyWith({bool? enabled,bool? showDate,bool? showTime,bool? use24Hour,String? dateFormat,double? fontSize,int? textColor,bool? backgroundEnabled,double? backgroundOpacity}) =>
    TimestampSettings(enabled:enabled??this.enabled,showDate:showDate??this.showDate,showTime:showTime??this.showTime,use24Hour:use24Hour??this.use24Hour,
      dateFormat:dateFormat??this.dateFormat,fontSize:fontSize??this.fontSize,textColor:textColor??this.textColor,
      backgroundEnabled:backgroundEnabled??this.backgroundEnabled,backgroundOpacity:backgroundOpacity??this.backgroundOpacity);
  static Future<TimestampSettings> load() async {
    final p=await SharedPreferences.getInstance(); final d=TimestampSettings.defaults();
    return TimestampSettings(enabled:p.getBool('enabled')??d.enabled,showDate:p.getBool('showDate')??d.showDate,
      showTime:p.getBool('showTime')??d.showTime,use24Hour:p.getBool('use24Hour')??d.use24Hour,
      dateFormat:p.getString('dateFormat')??d.dateFormat,fontSize:p.getDouble('fontSize')??d.fontSize,
      textColor:p.getInt('textColor')??d.textColor,backgroundEnabled:p.getBool('backgroundEnabled')??d.backgroundEnabled,
      backgroundOpacity:p.getDouble('backgroundOpacity')??d.backgroundOpacity);
  }
  Future<void> save() async { final p=await SharedPreferences.getInstance();
    await p.setBool('enabled',enabled); await p.setBool('showDate',showDate); await p.setBool('showTime',showTime);
    await p.setBool('use24Hour',use24Hour); await p.setString('dateFormat',dateFormat); await p.setDouble('fontSize',fontSize);
    await p.setInt('textColor',textColor); await p.setBool('backgroundEnabled',backgroundEnabled); await p.setDouble('backgroundOpacity',backgroundOpacity);
  }
}
