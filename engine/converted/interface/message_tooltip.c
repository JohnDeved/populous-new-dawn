#include "tooltips.h"

// 00432210
/* Tooltip text of a message tab */
int message_tooltip(char tab) { return message_kinds[(int8_t)messages[tab].kind].tooltip; }
