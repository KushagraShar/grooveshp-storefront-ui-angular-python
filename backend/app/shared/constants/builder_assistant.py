"""What one turn of the builder's assistant may hold. The agent gateway sets and enforces the same numbers."""

from typing import Final

# The most earlier turns of a conversation the editor sends with an ask (the gateway holds none).
BUILDER_ASSISTANT_HISTORY_MAX: Final = 20

# The longest message a person sends the assistant, in characters.
BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH: Final = 2000

# The longest text one earlier turn of the history carries, in characters.
BUILDER_ASSISTANT_TURN_MAX_LENGTH: Final = 8000

# The most bytes of a turn: a whole document, a conversation and a confirmed plan.
BUILDER_ASSISTANT_BODY_MAX_BYTES: Final = 1_048_576

# What a design given to the assistant may hold as it is sent, and the whole request that carries it.
BUILDER_REFERENCE_MAX_IMAGES: Final = 3
BUILDER_REFERENCE_IMAGE_BYTES: Final = 3_145_728
BUILDER_REFERENCE_HTML_BYTES: Final = 524_288
BUILDER_REFERENCE_BODY_BYTES: Final = 17_825_792
