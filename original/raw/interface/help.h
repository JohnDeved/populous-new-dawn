// The encyclopaedia. The interface lays its pages out and says what the pointer is on: the links of
// help_page and help_contents, window_button, and help_scroll_end
#pragma once
#include "../original.h"

enum { FIRST_TOPIC = 983, HOME_TOPIC = 984, HUD_TOPIC = 1046 };  // text numbers

#define SMALL static inline __attribute__((always_inline))

SMALL void show_topic(int topic)
{
  push_help_history(&help_history, help_topic - FIRST_TOPIC);
  help_scroll = 0;
  help_topic = topic;
}
