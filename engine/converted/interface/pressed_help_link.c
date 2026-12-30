#include "help.h"

// 00426ae0
/* Topic of the encyclopaedia link that was just pressed; 74 (not discovered) if the player does not
   know the thing; -1 none */
int __attribute__((fastcall)) pressed_help_link(T_help_text *text)
{
  const int32_t *place = text->link_place;
  int link = text->link;
  if (link == -1 || !left_click || click_x < place[0] || click_x >= place[2] || click_y < place[1] || click_y >= place[3])
    return -1;
  left_click = 0;
  text->link = -1;
  const T_help_link *rule = &help_links[link];
  return rule->known && !((code *)rule->known)(rule->model) ? 74 : link;
}
