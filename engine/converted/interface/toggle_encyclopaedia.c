#include "help.h"

enum { PAUSED = 2, NETWORK_GAME = 8 };  // session_flags

// 0045db60
/* Open (1), close (-1) or toggle (0) the encyclopaedia, with pause */
void toggle_encyclopaedia(char how)
{
  if (level_flags_1 & 0x80000000) return;
  if (how > 0 || (how == 0 && !window_is_open(2))) {
    if (window_is_open(2) && window_button_under_pointer() != -1) return;
    help_page_changed = 1;
    help_contents_changed = 1;
    choose_help_topic();
    open_window(2);
    tool_before_help = pointer_tool;
    spell_before_help = selected_spell;
    set_pointer_tool(0x11, &game_state.tribes[player_tribe]);
    if (!(session_flags & (PAUSED | NETWORK_GAME))) set_tribe_command(player_tribe, 0x1d, 0, 0);
    return;
  }
  close_window(2);
  if (session_flags & PAUSED) set_tribe_command(player_tribe, 0x1d, 0, 0);
  game_state.tribes[0].flags |= 0x400;
  set_pointer_tool((int8_t)tool_before_help, &game_state.tribes[player_tribe]);
  window_button = -1;
  selected_spell = spell_before_help;
}
