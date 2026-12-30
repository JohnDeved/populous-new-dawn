// The history of the encyclopaedia.
#include "files/files.h"
#include "interface/interface.h"
#include "records/interface.h"

// 0045d870
/** Ours is one place more than `room` says: after the 64th topic `keep_help_topic` writes behind the end. */
HOOKABLE void init_help_history() {
  help_history.room = 64;
  help_history.topics = static_cast<i32 *>(operator_new((help_history.room + 1) * sizeof(i32)));
  help_history.now = 0;
  help_history.count = 0;
}
