#include "../original.h"

// 00449080
/* Blend a skippable flyby to its end view in about two seconds, or cancel it if it has not begun */

void skip_flyby(void)

{
  undefined1 *puVar1;
  struct __attribute__((packed)) { undefined2 local_8[2]; undefined2 local_4; short sStack_2; } frame_8;

  if (((PART(game_state,838239,1) & 0x10) != 0) && ((PART(game_state,838239,1) & 1) != 0)) {
    if (PART(game_state,838236,1) == '\0') {
      if ((PART(game_state,838239,1) & 0x40) == 0) {
        PART(game_state,838546,4) = 0;
        PART(game_state,838566,4) = 0;
        PART(game_state,838630,4) = 0;
        if ((char)PART(game_state,838237,1) < '\v') {
          PART(game_state,838512,2) = (char)PART(game_state,838237,1) * 3;
        }
        else {
          PART(game_state,838512,2) = (char)PART(game_state,838237,1) * 2;
        }
        PART(game_state,838238,1) = 2;
        frame_8.local_4 = 0;
        frame_8.local_8[1] = PART(game_state,838242,2);
        frame_8.local_8[0] = 1;
        PART(game_state,838510,2) = 0;
        frame_8.sStack_2 = PART(game_state,838512,2);
        if (flyby_track_functions[2] != (void *)0x0) {
          (*flyby_track_functions[2])(frame_8.local_8);
        }
        PART(game_state,838238,1) = PART(game_state,838238,1) | 4;
        PART(frame_8.local_8[0],0,1) = 2;
        frame_8.local_8[1] = PART(game_state,838244,2);
        PART(game_state,838516,2) = frame_8.sStack_2;
        PART(game_state,838514,2) = 0;
        if (flyby_track_functions[4] != (void *)0x0) {
          (*flyby_track_functions[4])(frame_8.local_8);
        }
        PART(game_state,838238,1) = PART(game_state,838238,1) | 8;
        PART(frame_8.local_8[0],0,1) = 3;
        frame_8.local_8[1] = PART(game_state,838246,2);
        PART(game_state,838520,2) = frame_8.sStack_2;
        PART(game_state,838518,2) = 0;
        if (flyby_track_functions[6] != (void *)0x0) {
          (*flyby_track_functions[6])(frame_8.local_8);
        }
        PART(game_state,838239,1) = PART(game_state,838239,1) | 0x48;
        show_status_text(DAT_00973e1c,0x20,'\0',0);
        return;
      }
    }
    else {
      PART(game_state,838239,1) = PART(game_state,838239,1) & 0xfe;
      release_frame_limit(1);
      puVar1 = &game_state.tribes[player_tribe].field_0x34;
      if (*(short *)puVar1 != 0) {
        *(undefined2 *)puVar1 = 0;
        change_display_setting(0xc,0,0);
      }
      unlock_input(0x40);
    }
  }
  return;
}
