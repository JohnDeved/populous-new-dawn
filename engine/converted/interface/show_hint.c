#include "../original.h"

// 00499d90
/* Show a hint: a tab once per campaign, or a tooltip at a place every time */

void show_hint(uint param_1,undefined4 param_2)

{
  char cVar1;
  bool bVar2;
  undefined1 unaff_retaddr;
  struct __attribute__((packed)) { char local_5; char local_4; undefined1 uStack_3; short local_2; } frame_5;

  if (((byte)session_flags & 8) != 0) {
    return;
  }
  if (((byte)demo_flags & 0x10) != 0) {
    return;
  }
  if (((byte)game_state.game_flags & 2) != 0) {
    return;
  }
  if ((PART(session_flags,3,1) & 6) != 0) {
    return;
  }
  if ((PART(campaign_record,5008,4) & param_1) != 0) {
    return;
  }
  cVar1 = hint_kind(param_1,&frame_5.uStack_3,&frame_5.local_5,&frame_5.local_4,&frame_5.local_2);
  if ((((byte)session_flags_2 & 8) == 0) || (bVar2 = false, cVar1 != '\0')) {
    bVar2 = true;
  }
  if (!bVar2) {
    return;
  }
  if (frame_5.local_5 != '\0') {
    PART(campaign_record,5008,4) = PART(campaign_record,5008,4) | param_1;
  }
  if (cVar1 != '\0') {
    if (cVar1 == '\x01') {
      show_fixed_tooltip(CONCAT13(unaff_retaddr,(*(uint32_t *)&frame_5.uStack_3)),0,(short)frames_last_second * 3);
      return;
    }
    return;
  }
  add_message(3);
  if (newest_message != -1) {
    set_message_text(newest_message,param_2);
  }
  if (frame_5.local_4 == '\0') {
    messages[newest_message].flags = messages[newest_message].flags & 0xfffffffe;
    if (newest_message == -1) goto LAB_00499ee6;
    messages[newest_message].flags = messages[newest_message].flags & 0xfffffdff;
  }
  else if (newest_message != -1) {
    set_message_lifetime(newest_message,0x30);
    if (newest_message == -1) goto LAB_00499ee6;
    messages[newest_message].flags = messages[newest_message].flags | 0x200;
  }
  if (newest_message != -1) {
    messages[newest_message].flags = messages[newest_message].flags | 0x20000;
  }
LAB_00499ee6:
  if ((0 < frame_5.local_2) && (newest_message != -1)) {
    messages[newest_message].serial = -frame_5.local_2;
    return;
  }
  return;
}
