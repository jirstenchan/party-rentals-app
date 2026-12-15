import { createThemeStyles } from "@/hooks/use-theme";
import { ConfirmCreateModal } from "@/components/event/create-event-confirmation-modal";
import { Ionicons } from "@expo/vector-icons";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ScrollView,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { GestureDetector, GestureHandlerRootView, usePanGesture } from "react-native-gesture-handler";
import { useReducedMotion } from "react-native-reanimated";

import {
  DateTimePartField,
  parseLocalDateTime,
} from "@/components/event/date-time-field";
import { FormInput } from "@/components/event/form-input";
import { ImagePickerField } from "@/components/event/image-picker-field";
import { TableDraftList } from "@/components/event/table-draft-list";
import { TicketDraftList } from "@/components/event/ticket-draft-list";
import { ImageZoomPreview } from "@/components/image-zoom-preview";

import { TableModal } from "@/components/event/table-modal";
import { TicketModal } from "@/components/event/ticket-modal";
import { VenuePinField } from "@/components/event/venue-location";
import { BrandColors, Colors, Radius, Spacing } from "@/constants/theme";
import { createEvent, deleteEvent } from "@/data/event";
import {
  deleteEventGraphic,
  deleteEventImage,
  deleteHostQr,
  PickedImage,
  uploadEventGraphic,
  uploadEventImage,
  uploadHostQr,
} from "@/data/image";
import { problemFor } from "@/data/problem";
import { addTable, NewTable } from "@/data/table";
import { addTicket, NewTicket } from "@/data/ticket";


import { SafeAreaView } from "react-native-safe-area-context";
import { PartyLinkHeader } from "@/components/party-link-header";
import { useFocusedInputScroll } from "@/hooks/use-focused-input-scroll";
import type { VenuePin } from "@/lib/venue-pin";

const stepTitles = ["Event details", "Date & venue", "Tickets & tables", "Payment QR", "Review event"];
const stepFields = [
  ["coverPhoto", "title", "description"],
  ["startDate", "startClock", "endDate", "endClock", "location", "capacity"],
  ["tickets"],
  ["qrPayment"],
] as const;
const dateFormat = new Intl.DateTimeFormat("en-PH", { dateStyle: "full" });
const timeFormat = new Intl.DateTimeFormat("en-PH", { timeStyle: "short" });
const useNativeSlideDriver = Platform.OS !== "web";

type Props = {
  onGoHome: () => void;
  onExit: () => void;
};

type EventToCreate = {
  name: string;
  description: string;
  location: string;
  venuePin: VenuePin | null;
  capacity: number;
  startTime: Date;
  endTime: Date;
  map: PickedImage | null;
  qrPayment: PickedImage;
  eventGraphicImage: PickedImage;
  tickets: NewTicket[];
  tables: NewTable[];
};

export function CreateEventForm({ onGoHome, onExit }: Props) {
  const { theme, styles } = useStyles();
  const { scrollRef, scrollProps } = useFocusedInputScroll();
  const [step, setStep] = useState(0);
  const [pageWidth, setPageWidth] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [slideOffset] = useState(() => new Animated.Value(0));
  const [progress] = useState(() => new Animated.Value(1));
  const transitionInFlight = useRef(false);
  const pendingEntranceOffset = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();
  const [eventToConfirm, setEventToConfirm] = useState<EventToCreate | null>(null);
  const creating = useRef(false);
  const [isCreating, setIsCreating] = useState(false);
  const [creationResult, setCreationResult] = useState<{
    name: string;
    incompleteTables: boolean;
    visible: boolean;
  } | null>(null);
  const readyToLeave = useRef(false);
  const showingSuccess = creationResult?.visible === true;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [venuePin, setVenuePin] = useState<VenuePin | null>(null);
  const [capacity, setCapacity] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startClock, setStartClock] = useState("");
  const [endDate, setEndDate] = useState("");
  const [endClock, setEndClock] = useState("");
  const [validationTime, setValidationTime] = useState<number | null>(null);
  const [tickets, setTickets] = useState<NewTicket[]>([]);
  const [ticketModalVisible, setTicketModalVisible] = useState(false);
  const [status, setStatus] = useState("");
  const [map, setMap] = useState<PickedImage | null>(null);
  const [mapPreviewOpen, setMapPreviewOpen] = useState(false);
  const [qrPayment, setQrPayment] = useState<PickedImage | null>(null);
  const [tables, setTables] = useState<NewTable[]>([]);
  const [tableModalVisible, setTableModalVisible] = useState(false);
  const [eventGraphicImage, setEventGraphicImage] =
    useState<PickedImage | null>(null);

  const returnHome = useCallback(() => {
    if (!readyToLeave.current) return;
    readyToLeave.current = false;
    setCreationResult((result) => result && { ...result, visible: false });
    onGoHome();
  }, [onGoHome]);

  useEffect(() => {
    if (!creationResult?.visible) return;
    const timer = setTimeout(
      returnHome,
      creationResult.incompleteTables ? 5000 : 2500,
    );
    return () => clearTimeout(timer);
  }, [creationResult, returnHome]);

  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    const offset = pendingEntranceOffset.current;
    if (offset === null) return;

    pendingEntranceOffset.current = null;
    slideOffset.setValue(offset);
    Animated.timing(slideOffset, {
      toValue: 0,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: useNativeSlideDriver,
    }).start(({ finished }) => {
      if (!finished) return;
      transitionInFlight.current = false;
      setTransitioning(false);
    });
  }, [scrollRef, slideOffset, step]);

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(step + 1);
      return;
    }

    const animation = Animated.timing(progress, {
      toValue: step + 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduceMotion, step]);

  useEffect(() => () => slideOffset.stopAnimation(), [slideOffset]);

  const title = name.trim();
  const summary = description.trim();
  const venue = location.trim();
  const capacityNumber = Number(capacity);
  const startTime = parseLocalDateTime(startDate, startClock);
  const endTime = parseLocalDateTime(endDate, endClock);
  const eventErrors = (at: number | null) => ({
    coverPhoto: !eventGraphicImage ? "Add an event cover photo." : null,
    title: !title ? "Enter an event title." : null,
    description: !summary ? "Enter an event description." : null,
    startDate: !startDate
      ? "Select a start date."
      : startClock && !startTime
        ? "Choose a valid start date and time."
        : null,
    startClock: !startClock
      ? "Select a start time."
      : startTime && at !== null && startTime.getTime() <= at
        ? "Choose a start date and time in the future."
        : null,
    endDate: !endDate
      ? "Select an end date."
      : endClock && !endTime
        ? "Choose a valid end date and time."
        : null,
    endClock: !endClock
      ? "Select an end time."
      : startTime && endTime && endTime <= startTime
        ? "The event must end after it starts."
        : null,
    location: !venue ? "Enter the event location." : null,
    capacity: !capacity.trim()
      ? "Enter the event capacity."
      : !Number.isInteger(capacityNumber) || capacityNumber <= 0
        ? "Capacity must be a positive whole number."
        : null,
    qrPayment: !qrPayment ? "Upload a payment QR code." : null,
    tickets: tickets.length === 0 ? "Add at least one ticket." : null,
  });
  const validationErrors = eventErrors(validationTime);
  type FieldName = keyof typeof validationErrors;
  const fieldViews = useRef<
    Partial<Record<FieldName, ComponentRef<typeof View> | null>>
  >({});
  function renderField(
    field: FieldName,
    control: ReactNode,
    style?: StyleProp<ViewStyle>,
  ) {
    const error = validationTime !== null ? validationErrors[field] : null;
    return (
      <View
        collapsable={false}
        ref={(view) => {
          fieldViews.current[field] = view;
        }}
        style={[styles.field, style]}
      >
        {control}
        {error ? (
          <Text accessibilityRole="alert" style={styles.validationError}>
            {error}
          </Text>
        ) : null}
      </View>
    );
  }

  function resetForm() {
    setName("");
    setDescription("");
    setLocation("");
    setVenuePin(null);
    setCapacity("");
    setStartDate("");
    setStartClock("");
    setEndDate("");
    setEndClock("");
    setValidationTime(null);
    setTickets([]);
    setTables([]);
    setMap(null);
    setQrPayment(null);
    setEventGraphicImage(null);
  }

  function continueWizard(now: number) {
    if (creating.current || readyToLeave.current || transitionInFlight.current) return false;
    setCreationResult(null);
    setStatus("");
    setValidationTime(now);
    const errors = eventErrors(now);
    const invalidStep = stepFields.findIndex((fields) => fields.some((field) => errors[field] !== null));
    if (invalidStep >= 0 && invalidStep <= step) {
      if (invalidStep !== step) {
        return changeStep(invalidStep, now);
      }
      const firstInvalid = stepFields[step]?.find((field) => errors[field] !== null);
      const field = firstInvalid ? fieldViews.current[firstInvalid] : null;
      const scroll = scrollRef.current;
      const content = scroll?.getInnerViewRef();
      if (field && scroll && content) {
        field.measureLayout(content, (_x, y) =>
          scroll.scrollTo({ y: Math.max(0, y - Spacing.two), animated: true }),
        );
      }
      return false;
    }
    if (step < stepTitles.length - 1) return changeStep(step + 1);
    if (
      !startTime ||
      !endTime ||
      !qrPayment ||
      !eventGraphicImage
    ) {
      return false;
    }

    setEventToConfirm({
      name: title,
      description: summary,
      location: venue,
      venuePin,
      capacity: capacityNumber,
      startTime,
      endTime,
      map,
      qrPayment,
      eventGraphicImage,
      tickets,
      tables,
    });
    return false;
  }

  async function handleCreate(event: EventToCreate) {
    if (creating.current || readyToLeave.current) return;
    creating.current = true;
    setIsCreating(true);
    let uploadedMapPath: string | null = null;
    let uploadedQrPath: string | null = null;
    let uploadedGraphicImagePath: string | null = null;

    async function cleanupUploadedImages() {
      const results = await Promise.allSettled([
        ...(uploadedMapPath ? [deleteEventImage(uploadedMapPath)] : []),
        ...(uploadedQrPath ? [deleteHostQr(uploadedQrPath)] : []),
        ...(uploadedGraphicImagePath
          ? [deleteEventGraphic(uploadedGraphicImagePath)]
          : []),
      ]);
      return results.every((result) => result.status === "fulfilled");
    }

    try {
      const uploadedMap = event.map ? await uploadEventImage(event.map) : null;
      uploadedMapPath = uploadedMap?.path ?? null;
      const uploadedQr = await uploadHostQr(event.qrPayment);
      uploadedQrPath = uploadedQr.path;
      const uploadedGraphic = await uploadEventGraphic(event.eventGraphicImage);
      uploadedGraphicImagePath = uploadedGraphic.path;

      const created = await createEvent({
        name: event.name,
        description: event.description,
        location: event.location,
        venuePin: event.venuePin,
        capacity: event.capacity,
        startTime: event.startTime.toISOString(),
        endTime: event.endTime.toISOString(),
        status: "published",
        mapUrl: uploadedMap?.publicUrl ?? null,
        paymentQrUrl: uploadedQr.publicUrl,
        eventImageUrl: uploadedGraphic.publicUrl,
      });

      const ticketResults = await Promise.allSettled(
        event.tickets.map((ticket) =>
          addTicket({
            eventId: created.id,
            ...ticket,
          }),
        ),
      );

      if (ticketResults.some((r) => r.status === "rejected")) {
        // Every event needs a ticket, so undo the event and keep the form filled in
        await deleteEvent(created.id).catch(() => {});
        const cleanupSucceeded = await cleanupUploadedImages();
        setStatus(
          "Couldn't save the tickets, so the event wasn't created. Try again." +
            (cleanupSucceeded ? "" : " Uploaded images may need cleanup."),
        );
        return;
      }

      // Tables are optional, so they are only submitted once tickets succeed
      const tableResults = await Promise.allSettled(
        event.tables.map((table) => addTable({ eventId: created.id, ...table })),
      );

      resetForm();
      readyToLeave.current = true;
      setCreationResult({
        name: created.name,
        incompleteTables: tableResults.some((result) => result.status === "rejected"),
        visible: true,
      });
    } catch (e) {
      const cleanupSucceeded = await cleanupUploadedImages();
      setStatus(
        "Create failed: " +
          problemFor(e) +
          (cleanupSucceeded ? "" : " Uploaded images may need cleanup."),
      );
    } finally {
      creating.current = false;
      setIsCreating(false);
      setEventToConfirm(null);
    }
  }

  function changeStep(next: number, invalidAt: number | null = null) {
    if (transitionInFlight.current || next === step) return false;
    Keyboard.dismiss();

    if (reduceMotion || pageWidth === 0) {
      setValidationTime(invalidAt);
      setStep(next);
      return true;
    }

    const direction = next > step ? 1 : -1;
    transitionInFlight.current = true;
    setTransitioning(true);
    Animated.timing(slideOffset, {
      toValue: -direction * pageWidth,
      duration: 135,
      easing: Easing.in(Easing.quad),
      useNativeDriver: useNativeSlideDriver,
    }).start(({ finished }) => {
      if (!finished) return;
      pendingEntranceOffset.current = direction * pageWidth;
      setValidationTime(invalidAt);
      setStep(next);
    });
    return true;
  }

  function settleSwipe() {
    Animated.timing(slideOffset, {
      toValue: 0,
      duration: 170,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: useNativeSlideDriver,
    }).start();
  }

  function renderInput(field: FieldName, label: string, props: TextInputProps, column = false) {
    return renderField(
      field,
      <>
        <Text style={styles.label}>{label}</Text>
        <FormInput
          {...props}
          accessibilityLabel={label}
          cardStyle={styles.input}
          style={props.multiline ? styles.multiline : undefined}
        />
      </>,
      column ? styles.fieldColumn : undefined,
    );
  }

  function renderDate(
    field: FieldName,
    label: string,
    mode: "date" | "time",
    value: string,
    onChange: (value: string) => void,
    initialDate?: string,
  ) {
    return renderField(
      field,
      <>
        <Text style={styles.label}>{label}</Text>
        <DateTimePartField
          label={label}
          mode={mode}
          value={value}
          onChange={onChange}
          initialDate={initialDate}
          fieldColors={{ backgroundColor: styles.input.backgroundColor, borderColor: styles.input.borderColor }}
        />
      </>,
      styles.fieldColumn,
    );
  }

  const reviewRows = [
    ["Date", startTime ? dateFormat.format(startTime) : ""],
    ["Time", startTime && endTime
      ? `${timeFormat.format(startTime)} – ${startDate !== endDate ? dateFormat.format(endTime) + ", " : ""}${timeFormat.format(endTime)}`
      : ""],
    ["Venue", venue],
    ...(venuePin ? [["Map pin", "Set"]] : []),
    ["Capacity", `${capacityNumber} guests`],
    ["Admission", `${tickets.length} ticket ${tickets.length === 1 ? "type" : "types"} · ${tables.length} ${tables.length === 1 ? "table" : "tables"}`],
    ["Payment", "Host QR attached"],
  ];
  const submitting = isCreating || showingSuccess;
  const continueDisabled = submitting || transitioning || (step === 3 && !qrPayment);
  const canSwipeBack = step > 0;
  const canSwipeForward = step < stepTitles.length - 1 && !continueDisabled;
  const stepSwipe = usePanGesture({
    enabled: !submitting && !transitioning && !eventToConfirm &&
      !mapPreviewOpen && !ticketModalVisible && !tableModalVisible,
    runOnJS: true,
    maxPointers: 1,
    activeOffsetX: [-15, 15],
    failOffsetY: [-18, 18],
    onUpdate: ({ translationX }) => {
      if (reduceMotion || transitionInFlight.current) return;
      const canMove = translationX > 0 ? canSwipeBack : canSwipeForward;
      const distance = Math.max(-pageWidth, Math.min(pageWidth, translationX));
      slideOffset.setValue(canMove ? distance : distance * 0.16);
    },
    onDeactivate: ({ canceled, translationX, translationY }) => {
      const swiped = !canceled && Math.abs(translationX) >= 64 &&
        Math.abs(translationX) > Math.abs(translationY) * 1.25;
      if (swiped && translationX > 0 && canSwipeBack && changeStep(step - 1)) return;
      if (swiped && translationX < 0 && canSwipeForward && continueWizard(Date.now())) return;
      if (!reduceMotion && !transitionInFlight.current) settleSwipe();
    },
  });

  return (
    <GestureHandlerRootView style={styles.fill}>
      <PartyLinkHeader
        title="PartyLink create event"
        leftAction={{
          icon: "chevron-back",
          label: step === 0 ? "Go back" : "Previous step",
          onPress: () => {
            if (submitting || transitionInFlight.current) return;
            if (step === 0) onExit();
            else changeStep(step - 1);
          },
        }}
      />
      <SafeAreaView edges={["left", "right", "bottom"]} style={styles.page}>
        <View style={styles.progress}>
          <View style={styles.rowBetween}>
            <Text style={styles.progressLabel}>CREATE EVENT</Text>
            <Text style={styles.secondary}>Step {step + 1} of {stepTitles.length}</Text>
          </View>
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityLabel="Create event progress"
            aria-valuemin={1}
            aria-valuemax={stepTitles.length}
            aria-valuenow={step + 1}
          >
            {stepTitles.map((label, index) => (
              <View key={label} style={styles.segment}>
                <Animated.View
                  style={[
                    styles.segmentFill,
                    {
                      width: progress.interpolate({
                        inputRange: [index, index + 1],
                        outputRange: ["0%", "100%"],
                        extrapolate: "clamp",
                      }),
                    },
                  ]}
                />
              </View>
            ))}
          </View>
        </View>
        <GestureDetector gesture={stepSwipe} touchAction="pan-y">
          <View
            collapsable={false}
            onLayout={({ nativeEvent }) => setPageWidth(nativeEvent.layout.width)}
            style={styles.viewport}
          >
            <Animated.View
              pointerEvents={transitioning ? "none" : "auto"}
              style={[styles.fill, { transform: [{ translateX: slideOffset }] }]}
            >
              <ScrollView
                {...scrollProps}
                style={styles.fill}
                contentContainerStyle={styles.form}
                keyboardShouldPersistTaps="handled"
              >
                <Text accessibilityRole="header" style={styles.heading}>{stepTitles[step]}</Text>

                {step === 0 && (
                  <>
                    {renderField("coverPhoto", (
                      <>
                        <Text style={styles.label}>Cover photo</Text>
                        <ImagePickerField value={eventGraphicImage} onChange={setEventGraphicImage} text="Add event cover photo" showPreview={false}>
                          {eventGraphicImage ? (
                            <Image source={{ uri: eventGraphicImage.uri }} style={styles.cover} resizeMode="cover" />
                          ) : (
                            <View style={[styles.cover, styles.imagePlaceholder]}>
                              <Ionicons name="image-outline" size={27} color={theme.accent} />
                              <Text style={styles.label}>Add cover photo</Text>
                            </View>
                          )}
                        </ImagePickerField>
                      </>
                    ))}
                    {renderInput("title", "Event title", { value: name, onChangeText: setName, placeholder: "e.g. Rooftop Vibes" })}
                    {renderInput("description", "Description", { value: description, onChangeText: setDescription, placeholder: "Tell people what to expect", multiline: true })}
                  </>
                )}

                {step === 1 && (
                  <>
                    <View style={styles.field}>
                      <Text accessibilityRole="header" style={styles.sectionTitle}>Starting date and time</Text>
                      <View style={styles.columns}>
                        {renderDate("startDate", "Start date", "date", startDate, setStartDate)}
                        {renderDate("startClock", "Start time", "time", startClock, setStartClock)}
                      </View>
                    </View>
                    <View style={styles.field}>
                      <Text accessibilityRole="header" style={styles.sectionTitle}>Ending date and time</Text>
                      <View style={styles.columns}>
                        {renderDate("endDate", "End date", "date", endDate, setEndDate, startDate)}
                        {renderDate("endClock", "End time", "time", endClock, setEndClock)}
                      </View>
                    </View>
                    {renderInput("location", "Venue / location", { value: location, onChangeText: setLocation, placeholder: "Where is it happening?" })}
                    <VenuePinField pin={venuePin} location={venue} onChange={setVenuePin} />
                    <View style={styles.columns}>
                      {renderInput("capacity", "Capacity", { value: capacity, onChangeText: (value) => setCapacity(value.replace(/[^0-9]/g, "")), placeholder: "Guests", keyboardType: "numeric" }, true)}
                      <View style={[styles.field, styles.fieldColumn]}>
                        <Text style={styles.label}>Venue map</Text>
                        <ImagePickerField value={map} onChange={setMap} text="Add optional venue map" showPreview={false} allowsEditing={false}>
                          <View style={styles.input}>
                            <Text style={styles.secondary}>{map ? "Change map" : "Add map (optional)"}</Text>
                          </View>
                        </ImagePickerField>
                        {map && (
                          <Pressable accessibilityRole="button" onPress={() => setMap(null)}>
                            <Text style={styles.link}>Remove map</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                    {map && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Preview venue map"
                        accessibilityHint="Opens the map for zooming"
                        onPress={() => setMapPreviewOpen(true)}
                        style={({ pressed }) => [styles.mapPreview, pressed && styles.pressed]}
                      >
                        <Image source={{ uri: map.uri }} resizeMode="contain" style={styles.mapImage} />
                        <View style={styles.mapPreviewLabel}>
                          <Ionicons name="expand-outline" size={16} color={theme.accent} />
                          <Text style={styles.link}>Preview venue map</Text>
                        </View>
                      </Pressable>
                    )}
                  </>
                )}

                {step === 2 && (
                  <>
                    {renderField("tickets", (
                      <View style={styles.rowBetween}>
                        <Text style={styles.sectionTitle}>Tickets</Text>
                        <Pressable accessibilityRole="button" style={styles.add} onPress={() => setTicketModalVisible(true)}>
                          <Text style={styles.link}>+ Add ticket</Text>
                        </Pressable>
                      </View>
                    ))}
                    <TicketDraftList tickets={tickets} onRemove={(index) => setTickets((previous) => previous.filter((_, i) => i !== index))} />
                    <View style={styles.rowBetween}>
                      <Text style={styles.sectionTitle}>Tables</Text>
                      <Pressable accessibilityRole="button" style={styles.add} onPress={() => setTableModalVisible(true)}>
                        <Text style={styles.link}>+ Add table</Text>
                      </Pressable>
                    </View>
                    <TableDraftList tables={tables} onRemove={(index) => setTables((previous) => previous.filter((_, i) => i !== index))} />
                  </>
                )}

                {step === 3 && (
                  <>
                    <Text style={styles.secondary}>Guests scan this code to pay you directly.</Text>
                    {renderField("qrPayment", (
                      <>
                        <Text style={styles.label}>Payment QR image</Text>
                        <View style={styles.qrPanel}>
                          {qrPayment ? (
                            <Image source={{ uri: qrPayment.uri }} style={styles.qrImage} resizeMode="contain" />
                          ) : (
                            <>
                              <Text style={styles.sectionTitle}>Add your payment QR</Text>
                              <Text style={styles.secondary}>Choose a QR image from your device.</Text>
                            </>
                          )}
                          <ImagePickerField value={qrPayment} onChange={setQrPayment} text="Choose QR image" aspect={[1, 1]} showPreview={false}>
                            <View style={styles.primary}>
                              <Text style={styles.primaryLabel}>{qrPayment ? "Change QR image" : "Choose QR image"}</Text>
                            </View>
                          </ImagePickerField>
                        </View>
                      </>
                    ))}
                  </>
                )}

                {step === 4 && (
                  <>
                    {eventGraphicImage && <Image source={{ uri: eventGraphicImage.uri }} style={styles.reviewCover} resizeMode="cover" />}
                    <View style={styles.field}>
                      <Text style={styles.sectionTitle}>{title}</Text>
                      <Text style={styles.secondary}>{summary}</Text>
                    </View>
                    <View style={styles.review}>
                      {reviewRows.map(([label, value]) => (
                        <View key={label} style={styles.reviewRow}>
                          <Text style={styles.secondary}>{label}</Text>
                          <Text style={styles.reviewValue}>{value}</Text>
                        </View>
                      ))}
                    </View>
                  </>
                )}
              </ScrollView>
            </Animated.View>
          </View>
        </GestureDetector>
        <View style={styles.footer}>
          {step === 3 && !qrPayment && <Text style={styles.secondary}>Add an image to continue.</Text>}
          {status ? <Text accessibilityRole="alert" style={styles.validationError}>{status}</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: continueDisabled, busy: isCreating }}
            disabled={continueDisabled}
            onPress={() => continueWizard(Date.now())}
            style={({ pressed }) => [styles.primary, continueDisabled && styles.disabled, pressed && styles.pressed]}
          >
            {isCreating && <ActivityIndicator size="small" color={BrandColors.white} />}
            <Text style={styles.primaryLabel}>{isCreating ? "Creating event…" : step === 4 ? "Create event" : "Continue"}</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      {mapPreviewOpen && map && (
        <ImageZoomPreview
          dialogLabel="Venue map preview"
          imageLabel="Venue floor plan"
          closeLabel="Close venue map preview"
          uri={map.uri}
          aspectRatio={map.width && map.height ? map.width / map.height : 16 / 9}
          onClose={() => setMapPreviewOpen(false)}
        />
      )}
      <TicketModal visible={ticketModalVisible} onClose={() => setTicketModalVisible(false)} onSave={(ticket) => setTickets((previous) => [...previous, ticket])} />
      <TableModal visible={tableModalVisible} onClose={() => setTableModalVisible(false)} onSave={(table) => setTables((previous) => [...previous, table])} />
      <ConfirmCreateModal
        visible={eventToConfirm !== null || showingSuccess}
        creating={isCreating}
        result={creationResult}
        onCancel={() => {
          if (!creating.current) setEventToConfirm(null);
        }}
        onConfirm={() => eventToConfirm && void handleCreate(eventToConfirm)}
        onDone={returnHome}
      />
    </GestureHandlerRootView>
  );
}

const useStyles = createThemeStyles((theme) => {
  const surface = theme === Colors.dark ? "#211C26" : theme.backgroundElement;
  const border = theme === Colors.dark ? "#39313F" : theme.border;

  return StyleSheet.create({
    fill: { flex: 1 },
    page: { flex: 1, width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: 22 },
    progress: { gap: 8, paddingTop: 10, paddingBottom: 18 },
    rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
    progressLabel: { color: theme.accent, fontSize: 11, fontWeight: "800" },
    progressTrack: { flexDirection: "row", gap: 5 },
    segment: { flex: 1, height: 3, overflow: "hidden", borderRadius: Radius.full, backgroundColor: border },
    segmentFill: { height: "100%", borderRadius: Radius.full, backgroundColor: BrandColors.purple },
    viewport: { flex: 1, overflow: "hidden" },
    form: { gap: 17, paddingBottom: 18 },
    heading: { color: theme.text, fontSize: 29, lineHeight: 35, fontWeight: "800", marginBottom: 4 },
    field: { gap: 6 },
    fieldColumn: { flex: 1, minWidth: 0 },
    columns: { flexDirection: "row", gap: 12 },
    label: { color: theme.text, fontSize: 13, lineHeight: 18, fontWeight: "600" },
    secondary: { color: theme.textSecondary, fontSize: 13, lineHeight: 18 },
    input: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 9, justifyContent: "center", borderRadius: Radius.medium, borderWidth: 1, borderColor: border, backgroundColor: surface },
    multiline: { minHeight: 68, textAlignVertical: "top" },
    cover: { width: "100%", aspectRatio: 2.25, borderRadius: Radius.medium },
    mapPreview: { overflow: "hidden", borderRadius: Radius.medium, backgroundColor: surface, borderColor: border, borderWidth: 1 },
    mapImage: { width: "100%", height: 170 },
    mapPreviewLabel: { flexDirection: "row", alignItems: "center", justifyContent: "center", padding: 8, gap: 6 },
    imagePlaceholder: { alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: surface, borderWidth: 1, borderColor: border },
    link: { color: theme.accent, fontWeight: "700", fontSize: 13, lineHeight: 20 },
    add: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: Radius.medium, backgroundColor: surface },
    sectionTitle: { color: theme.text, fontWeight: "800", fontSize: 19, lineHeight: 24 },
    qrPanel: { backgroundColor: surface, borderRadius: Radius.large, padding: 16, gap: 12 },
    qrImage: { width: "100%", aspectRatio: 1, maxHeight: 220, borderRadius: Radius.medium },
    reviewCover: { width: "100%", aspectRatio: 3, borderRadius: Radius.medium },
    review: { borderWidth: 1, borderColor: border, borderRadius: Radius.medium, backgroundColor: surface, paddingHorizontal: 12 },
    reviewRow: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: border },
    reviewValue: { color: theme.text, fontSize: 13, lineHeight: 18, fontWeight: "700", flexShrink: 1, textAlign: "right" },
    footer: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: border, paddingVertical: 14, gap: 8 },
    primary: { minHeight: 46, paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: BrandColors.purple, borderRadius: Radius.medium },
    primaryLabel: { fontSize: 14, fontWeight: "800", color: BrandColors.white },
    disabled: { backgroundColor: theme.backgroundSelected },
    pressed: { opacity: 0.8 },
    validationError: { color: theme.danger, fontSize: 13, lineHeight: 18 },
  });
});
