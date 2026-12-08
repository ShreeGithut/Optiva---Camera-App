import 'package:flutter/material.dart';
import 'timestamp_settings.dart';
class TimestampStudioPage extends StatefulWidget {
  const TimestampStudioPage({super.key});
  @override State<TimestampStudioPage> createState()=>_TimestampStudioPageState();
}
class _TimestampStudioPageState extends State<TimestampStudioPage> {
  TimestampSettings s=TimestampSettings.defaults(); bool loading=true;
  @override void initState(){super.initState();TimestampSettings.load().then((v){if(mounted)setState(() { s = v; loading = false; });});}
  Future<void> save() async {await s.save();if(mounted)ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Preferences saved')));}
  @override Widget build(BuildContext context) {
    if(loading)return const Scaffold(body:Center(child:CircularProgressIndicator()));
    return Scaffold(appBar:AppBar(title:const Text('TIMESTAMP STUDIO',style:TextStyle(letterSpacing:1.4))),
      body:ListView(padding:const EdgeInsets.all(20),children:[
        Container(height:130,padding:const EdgeInsets.all(16),alignment:Alignment.bottomLeft,
          decoration:BoxDecoration(color:const Color(0xFF242424),borderRadius:BorderRadius.circular(18)),
          child:Text('08/12/2026  14:35:20',style:TextStyle(color:Color(s.textColor),fontSize:s.fontSize))),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Enable timestamp'),value:s.enabled,onChanged:(v)=>setState(()=>s=s.copyWith(enabled:v))),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Show date'),value:s.showDate,onChanged:(v)=>setState(()=>s=s.copyWith(showDate:v))),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Show time'),value:s.showTime,onChanged:(v)=>setState(()=>s=s.copyWith(showTime:v))),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('24-hour time'),value:s.use24Hour,onChanged:(v)=>setState(()=>s=s.copyWith(use24Hour:v))),
        const SizedBox(height:10),const Text('DATE FORMAT'),
        DropdownButtonFormField<String>(value:s.dateFormat,items:const [
          DropdownMenuItem(value:'dd/MM/yyyy',child:Text('DD/MM/YYYY')),
          DropdownMenuItem(value:'MM/dd/yyyy',child:Text('MM/DD/YYYY')),
          DropdownMenuItem(value:'yyyy/MM/dd',child:Text('YYYY/MM/DD')),
          DropdownMenuItem(value:'dd MMM yyyy',child:Text('DD MMM YYYY'))],
          onChanged:(v){if(v!=null)setState(()=>s=s.copyWith(dateFormat:v));}),
        const SizedBox(height:18),Text('FONT SIZE  ${s.fontSize.round()}'),
        Slider(min:9,max:32,divisions:23,value:s.fontSize,onChanged:(v)=>setState(()=>s=s.copyWith(fontSize:v))),
        const Text('TEXT COLOR'),
        Wrap(spacing:12,children:[0xFFFFFFFF,0xFFC8C8C8,0xFFFFD700,0xFFFF5252,0xFF64B5F6,0xFF81C784].map((c)=>GestureDetector(
          onTap:()=>setState(()=>s=s.copyWith(textColor:c)),child:Container(width:34,height:34,decoration:BoxDecoration(
            color:Color(c),shape:BoxShape.circle,border:Border.all(color:s.textColor==c?Colors.white:Colors.white24,width:s.textColor==c?3:1))))).toList()),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Timestamp background'),value:s.backgroundEnabled,onChanged:(v)=>setState(()=>s=s.copyWith(backgroundEnabled:v))),
        if(s.backgroundEnabled) ...[const Text('BACKGROUND OPACITY'),Slider(min:.05,max:.9,value:s.backgroundOpacity,onChanged:(v)=>setState(()=>s=s.copyWith(backgroundOpacity:v)))],
        const SizedBox(height:18),FilledButton(onPressed:save,child:const Text('SAVE PREFERENCES')),
        const SizedBox(height:10),const Text('Starter milestone: timestamp settings currently update the viewfinder overlay and persist locally. Permanent photo/video stamping is a follow-up media-processing feature.',style:TextStyle(color:Colors.white54,fontSize:12)),
      ]));
  }
}
