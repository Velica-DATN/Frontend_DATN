import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Button,
  Input,
  Space,
  Typography,
  List,
  Avatar,
  Tag,
  Modal,
  Form,
  Progress,
  Radio,
  Popconfirm,
  Empty,
  message,
  Row,
  Col,
} from 'antd';
import {
  MessageSquare,
  Plus,
  Send,
  Edit,
  Trash2,
  BarChart2,
  CheckCircle2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { mockService } from '../../../../api/mocks/mockService';
import { ClassroomPost, ClassroomPoll } from '../../../../interfaces/velica.interfaces';
import { ROLE } from '../../../../constants/roleConstants';
import { notifySuccess, notifyError } from '../../../../utils/notify';

const { Text, Paragraph } = Typography;

interface ClassStreamTabProps {
  classId: string;
}

export const ClassStreamTab: React.FC<ClassStreamTabProps> = ({ classId }) => {
  const { t } = useTranslation();
  const currentUser = mockService.getCurrentUser();
  const currentRole = mockService.getCurrentRole();
  const isTeacher = currentRole === ROLE.TEACHER || currentRole === ROLE.ADMIN;

  const [posts, setPosts] = useState<ClassroomPost[]>([]);
  const [polls, setPolls] = useState<ClassroomPoll[]>([]);
  const [loading, setLoading] = useState(false);

  // Post modal
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<ClassroomPost | null>(null);
  const [postForm] = Form.useForm();

  // Poll modal
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [pollForm] = Form.useForm();

  // Comment draft per post
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [editingComment, setEditingComment] = useState<{ postId: string; commentId: string; content: string } | null>(null);

  const loadStream = useCallback(async () => {
    setLoading(true);
    try {
      const [pList, pollList] = await Promise.all([
        mockService.getClassPosts(classId),
        mockService.getClassPolls(classId),
      ]);
      setPosts(pList);
      setPolls(pollList);
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    loadStream();
  }, [loadStream]);

  const handleSavePost = async () => {
    try {
      const values = await postForm.validateFields();
      if (editingPost) {
        await mockService.updateClassPost(editingPost.id, values.title.trim(), values.content.trim());
        notifySuccess(t('classroom.stream.postUpdated'));
      } else {
        await mockService.createClassPost(classId, values.title.trim(), values.content.trim());
        notifySuccess(t('classroom.stream.postCreated'));
      }
      setPostModalOpen(false);
      setEditingPost(null);
      postForm.resetFields();
      loadStream();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('classroom.stream.postSaveErr'));
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await mockService.deleteClassPost(postId);
      notifySuccess(t('classroom.stream.postDeleted'));
      loadStream();
    } catch (err) {
      notifyError(err, t('classroom.stream.postDeleteErr'));
    }
  };

  const handleAddComment = async (postId: string) => {
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    try {
      await mockService.addPostComment(postId, text);
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      notifySuccess(t('classroom.stream.commentAdded'));
      loadStream();
    } catch (err) {
      notifyError(err, t('classroom.stream.commentAddErr'));
    }
  };

  const handleSaveEditedComment = async () => {
    if (!editingComment || !editingComment.content.trim()) return;
    try {
      await mockService.updatePostComment(editingComment.postId, editingComment.commentId, editingComment.content.trim());
      setEditingComment(null);
      notifySuccess(t('classroom.stream.commentUpdated'));
      loadStream();
    } catch (err) {
      notifyError(err, t('classroom.stream.commentUpdateErr'));
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    try {
      await mockService.deletePostComment(postId, commentId);
      notifySuccess(t('classroom.stream.commentDeleted'));
      loadStream();
    } catch (err) {
      notifyError(err, t('classroom.stream.commentDeleteErr'));
    }
  };

  const handleCreatePoll = async () => {
    try {
      const values = await pollForm.validateFields();
      const optionTexts = (values.optionsText as string)
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      if (optionTexts.length < 2) {
        notifyError(t('classroom.stream.pollMinOptionsErr'));
        return;
      }
      await mockService.createClassPoll(classId, values.question.trim(), optionTexts);
      setPollModalOpen(false);
      pollForm.resetFields();
      notifySuccess(t('classroom.stream.pollCreated'));
      loadStream();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      notifyError(err, t('classroom.stream.pollCreateErr'));
    }
  };

  const handleVote = async (pollId: string, optionId: string) => {
    try {
      await mockService.voteClassPoll(pollId, optionId);
      notifySuccess(t('classroom.stream.voteRecorded'));
      loadStream();
    } catch (err) {
      notifyError(err, t('classroom.stream.voteErr'));
    }
  };

  const handleDeletePoll = async (pollId: string) => {
    try {
      await mockService.deleteClassPoll(pollId);
      notifySuccess(t('classroom.stream.pollDeleted'));
      loadStream();
    } catch (err) {
      notifyError(err, t('classroom.stream.pollDeleteErr'));
    }
  };

  return (
    <div className="animate-fade-in">
      {isTeacher && (
        <div className="d-flex justify-end gap-2 mb-4 flex-wrap">
          <Button
            icon={<BarChart2 size={15} />}
            onClick={() => {
              pollForm.resetFields();
              setPollModalOpen(true);
            }}
          >
            {t('classroom.createPoll')}
          </Button>
          <Button
            type="primary"
            icon={<Plus size={15} />}
            onClick={() => {
              setEditingPost(null);
              postForm.resetFields();
              setPostModalOpen(true);
            }}
            className="velica-btn-primary"
          >
            {t('classroom.createPost')}
          </Button>
        </div>
      )}

      <Row gutter={[20, 20]}>
        <Col xs={24} lg={15}>
          {posts.length === 0 && !loading ? (
            <Card className="velica-card">
              <Empty description={t('common.noData')} />
            </Card>
          ) : (
            <div className="d-flex flex-col gap-4">
              {posts.map((post) => (
                <Card
                  key={post.id}
                  className="velica-card"
                  title={
                    <div className="d-flex items-center justify-between flex-wrap gap-2">
                      <div className="d-flex items-center gap-2">
                        <Avatar className="velica-avatar-brand">
                          {post.authorName.split(' ').pop()?.[0] || 'T'}
                        </Avatar>
                        <div>
                          <div className="font-bold text-sm text-primary-color">{post.title}</div>
                          <div className="text-2xs text-muted-color font-normal">
                            {post.authorName} — {new Date(post.createdAt).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      {isTeacher && (
                        <Space size={4}>
                          <Button
                            type="text"
                            size="small"
                            icon={<Edit size={14} />}
                            onClick={() => {
                              setEditingPost(post);
                              postForm.setFieldsValue({ title: post.title, content: post.content });
                              setPostModalOpen(true);
                            }}
                          />
                          <Popconfirm
                            title={t('common.delete')}
                            onConfirm={() => handleDeletePost(post.id)}
                            okText={t('common.confirm')}
                            cancelText={t('common.cancel')}
                          >
                            <Button type="text" size="small" danger icon={<Trash2 size={14} />} />
                          </Popconfirm>
                        </Space>
                      )}
                    </div>
                  }
                >
                  <Paragraph className="text-sm text-secondary-color mb-3">
                    {post.content}
                  </Paragraph>

                  <div className="border-top pt-3">
                    <div className="text-xs font-semibold text-muted-color mb-2 d-flex items-center gap-1">
                      <MessageSquare size={13} />
                      <span>{t('classroom.comments')} ({post.comments.length})</span>
                    </div>

                    <List
                      size="small"
                      dataSource={post.comments}
                      locale={{ emptyText: ' ' }}
                      renderItem={(cmt) => {
                        const canModify = isTeacher || cmt.authorId === currentUser.id;
                        const isEditingThis = editingComment?.commentId === cmt.id;
                        return (
                          <List.Item className="px-0 py-1.5 border-0">
                            <div className="w-100 p-2 rounded-2 bg-slate-50 border border-slate-100">
                              <div className="d-flex items-center justify-between gap-2 mb-1">
                                <div className="d-flex items-center gap-1.5">
                                  <Text strong className="text-xs">{cmt.authorName}</Text>
                                  <Tag color={cmt.authorRole === ROLE.TEACHER ? 'geekblue' : 'default'} className="m-0 text-2xs">
                                    {t(`roles.${cmt.authorRole}`)}
                                  </Tag>
                                </div>
                                {canModify && (
                                  <Space size={2}>
                                    <Button
                                      type="text"
                                      size="small"
                                      icon={<Edit size={12} />}
                                      onClick={() =>
                                        setEditingComment({
                                          postId: post.id,
                                          commentId: cmt.id,
                                          content: cmt.content,
                                        })
                                      }
                                    />
                                    <Button
                                      type="text"
                                      size="small"
                                      danger
                                      icon={<Trash2 size={12} />}
                                      onClick={() => handleDeleteComment(post.id, cmt.id)}
                                    />
                                  </Space>
                                )}
                              </div>
                              {isEditingThis ? (
                                <Space.Compact className="w-100">
                                  <Input
                                    size="small"
                                    value={editingComment.content}
                                    onChange={(e) =>
                                      setEditingComment({ ...editingComment, content: e.target.value })
                                    }
                                    onPressEnter={handleSaveEditedComment}
                                  />
                                  <Button size="small" type="primary" onClick={handleSaveEditedComment}>
                                    {t('common.save')}
                                  </Button>
                                </Space.Compact>
                              ) : (
                                <div className="text-xs text-primary-color">{cmt.content}</div>
                              )}
                            </div>
                          </List.Item>
                        );
                      }}
                    />

                    <div className="d-flex gap-2 mt-2">
                      <Input
                        size="small"
                        placeholder={t('classroom.writeComment')}
                        value={commentDrafts[post.id] || ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        onPressEnter={() => handleAddComment(post.id)}
                      />
                      <Button
                        size="small"
                        type="primary"
                        icon={<Send size={13} />}
                        onClick={() => handleAddComment(post.id)}
                        className="velica-btn-primary"
                      />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Col>

        <Col xs={24} lg={9}>
          <Card
            title={
              <div className="d-flex items-center gap-2">
                <BarChart2 size={16} className="text-brand-color" />
                <span className="font-bold text-sm">{t('classroom.createPoll')}</span>
              </div>
            }
            className="velica-card"
          >
            {polls.length === 0 ? (
              <Empty description={t('common.noData')} />
            ) : (
              <div className="d-flex flex-col gap-3">
                {polls.map((poll) => {
                  const totalVotes = poll.options.reduce((sum, o) => sum + o.voterIds.length, 0);
                  const myVote = poll.options.find((o) => o.voterIds.includes(currentUser.id))?.id;

                  return (
                    <div key={poll.id} className="p-3 rounded-3 border bg-slate-50">
                      <div className="d-flex items-start justify-between gap-2 mb-2">
                        <Text strong className="text-xs text-primary-color">
                          {poll.question}
                        </Text>
                        {isTeacher && (
                          <Button
                            type="text"
                            size="small"
                            danger
                            icon={<Trash2 size={13} />}
                            onClick={() => handleDeletePoll(poll.id)}
                          />
                        )}
                      </div>

                      <Radio.Group
                        value={myVote}
                        onChange={(e) => handleVote(poll.id, e.target.value)}
                        className="w-100 d-flex flex-col gap-2"
                      >
                        {poll.options.map((opt) => {
                          const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                          return (
                            <div key={opt.id} className="p-2 bg-white rounded border">
                              <div className="d-flex items-center justify-between gap-2 mb-1">
                                <Radio value={opt.id} className="text-xs font-medium">
                                  {opt.text}
                                </Radio>
                                <span className="text-2xs font-semibold text-brand-color">
                                  {opt.voterIds.length} ({pct}%)
                                </span>
                              </div>
                              <Progress percent={pct} size="small" showInfo={false} strokeColor="#0B63CE" />
                            </div>
                          );
                        })}
                      </Radio.Group>

                      <div className="text-2xs text-muted-color mt-2 d-flex items-center justify-between">
                        <span>{poll.createdBy}</span>
                        <span>
                          <CheckCircle2 size={11} className="inline me-1" />
                          {totalVotes} votes
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>
      </Row>

      <Modal
        title={editingPost ? t('common.edit') : t('classroom.createPost')}
        open={postModalOpen}
        onCancel={() => setPostModalOpen(false)}
        onOk={handleSavePost}
        centered
        okText={t('common.save')}
        cancelText={t('common.cancel')}
      >
        <Form form={postForm} layout="vertical" className="mt-3">
          <Form.Item name="title" label="Title" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="content" label="Content" rules={[{ required: true }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('classroom.createPoll')}
        open={pollModalOpen}
        onCancel={() => setPollModalOpen(false)}
        onOk={handleCreatePoll}
        centered
        okText={t('common.create')}
        cancelText={t('common.cancel')}
      >
        <Form form={pollForm} layout="vertical" className="mt-3">
          <Form.Item name="question" label="Question" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="optionsText"
            label="Options (one per line)"
            rules={[{ required: true }]}
          >
            <Input.TextArea rows={4} placeholder={'Option 1\nOption 2\nOption 3'} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
